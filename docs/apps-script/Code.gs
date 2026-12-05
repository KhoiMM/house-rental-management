var HOUSE_IDS = [
  "House 1",
  "House 2",
  "House 3",
  "House 4",
  "House 5",
  "House 6",
  "House 7",
  "House 8"
];

var HISTORY_HEADERS = [
  "period",
  "baseRent",
  "elecCost",
  "oldWater",
  "newWater",
  "waterUsed",
  "waterUnitPrice",
  "waterCost",
  "totalCost"
];

function deleteHistoryForConfiguredPeriod() {
  var targetMonth = 0;
  var targetYear = 0;

  if (!Number.isInteger(targetMonth) || targetMonth < 1 || targetMonth > 12 ||
      !Number.isInteger(targetYear) || targetYear < 1000 || targetYear > 9999) {
    throw new Error("Set targetMonth (1-12) and targetYear (4-digit year) before running.");
  }

  var period = (targetMonth < 10 ? "0" : "") + targetMonth + "/" + targetYear;
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var timeZone = spreadsheet.getSpreadsheetTimeZone();
  var targets = [];

  for (var i = 0; i < HOUSE_IDS.length; i++) {
    var houseId = HOUSE_IDS[i];
    var historySheet = spreadsheet.getSheetByName(houseId);
    if (!historySheet) throw new Error("Missing history tab " + houseId);

    var lastColumn = historySheet.getLastColumn();
    if (lastColumn < 1) throw new Error("Missing history headers in " + houseId);

    var headers = historySheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    var periodColumn = -1;
    for (var c = 0; c < headers.length; c++) {
      if (String(headers[c]).trim() === "period") {
        periodColumn = c + 1;
        break;
      }
    }
    if (periodColumn === -1) throw new Error("Missing period column in " + houseId);

    var rowsToDelete = [];
    var lastRow = historySheet.getLastRow();
    if (lastRow >= 2) {
      var periodValues = historySheet.getRange(2, periodColumn, lastRow - 1, 1).getValues();
      for (var r = 0; r < periodValues.length; r++) {
        var value = periodValues[r][0];
        var rowPeriod = value instanceof Date
          ? Utilities.formatDate(value, timeZone, "MM/yyyy")
          : String(value == null ? "" : value).trim();
        if (rowPeriod === period) rowsToDelete.push(r + 2);
      }
    }
    targets.push({ sheet: historySheet, houseId: houseId, rows: rowsToDelete });
  }

  var summary = { period: period, deletedCount: 0, houses: [] };
  for (var h = 0; h < targets.length; h++) {
    var target = targets[h];
    for (var d = target.rows.length - 1; d >= 0; d--) {
      target.sheet.deleteRow(target.rows[d]);
    }
    summary.deletedCount += target.rows.length;
    summary.houses.push({ houseId: target.houseId, deletedCount: target.rows.length });
  }

  Logger.log(JSON.stringify(summary));
  return summary;
}

function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeHouseName(value) {
  return String(value == null ? "" : value)
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function mapHouseNameToHouse(name, houses) {
  var normalizedName = normalizeHouseName(name);
  if (!normalizedName) {
    return { ok: false, code: "invalid_payload", message: "House name is required" };
  }

  var matches = [];
  houses.forEach(function (house) {
    var candidates = [house.houseName].concat(house.aliases || []);
    var matchesHouse = candidates.some(function (candidate) {
      return normalizeHouseName(candidate) === normalizedName;
    });
    if (matchesHouse) matches.push(house);
  });

  if (matches.length === 1) {
    return {
      ok: true,
      houseId: matches[0].houseId,
      houseName: matches[0].houseName
    };
  }
  if (matches.length > 1) {
    return { ok: false, code: "ambiguous_house", message: "House name matches multiple houses" };
  }
  return { ok: false, code: "missing_house", message: "House name does not match configured names or aliases" };
}

function valuesMatch(actual, expected) {
  return Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-9;
}

function doGet(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet();
    var configSheet = sheet.getSheetByName("Config");
    if (!configSheet) {
      return jsonOutput({ ok: false, errors: [{ code: "missing_house", message: "Missing Config tab" }] });
    }

    var values = configSheet.getDataRange().getValues();
    if (values.length < 2) {
      return jsonOutput({ ok: false, errors: [{ code: "missing_house", message: "Config has no house rows" }] });
    }

    var configHeaders = values[0].map(function (value) { return String(value).trim(); });
    var index = {};
    configHeaders.forEach(function (header, column) { index[header] = column; });
    var requiredHeaders = ["houseId", "houseName", "baseRent", "waterUnitPrice"];
    for (var h = 0; h < requiredHeaders.length; h++) {
      if (typeof index[requiredHeaders[h]] !== "number") {
        return jsonOutput({
          ok: false,
          errors: [{ code: "invalid_payload", message: "Missing Config column: " + requiredHeaders[h] }]
        });
      }
    }

    var houseMap = {};
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var houseId = String(row[index.houseId] || "").trim();
      if (HOUSE_IDS.indexOf(houseId) === -1) continue;

      var aliasesValue = typeof index.aliasNames === "number" ? row[index.aliasNames] : "";
      var aliasNames = String(aliasesValue || "")
        .split("|")
        .map(function (alias) { return alias.trim(); })
        .filter(function (alias) { return alias.length > 0; });

      houseMap[houseId] = {
        houseId: houseId,
        houseName: String(row[index.houseName] || "").trim(),
        baseRent: Number(row[index.baseRent]),
        waterUnitPrice: Number(row[index.waterUnitPrice]),
        aliases: aliasNames
      };
    }

    var houses = [];
    var waterUnitPrice = 0;
    for (var i = 0; i < HOUSE_IDS.length; i++) {
      var id = HOUSE_IDS[i];
      var house = houseMap[id];
      if (!house) {
        return jsonOutput({
          ok: false,
          errors: [{ code: "missing_house", houseId: id, message: "Missing config for " + id }]
        });
      }
      if (!house.houseName || !isFinite(house.baseRent) || house.baseRent < 0 ||
          !isFinite(house.waterUnitPrice) || house.waterUnitPrice < 0) {
        return jsonOutput({
          ok: false,
          errors: [{ code: "invalid_payload", houseId: id, message: "Invalid config for " + id }]
        });
      }
      if (i === 0) waterUnitPrice = house.waterUnitPrice;

      var historySheet = sheet.getSheetByName(id);
      var lastPeriod = "";
      var lastNewWater = 0;
      if (historySheet && historySheet.getLastRow() >= 2) {
        var historyValues = historySheet.getDataRange().getValues();
        var historyHeaders = historyValues[0].map(function (value) { return String(value).trim(); });
        var historyIndex = {};
        historyHeaders.forEach(function (header, column) { historyIndex[header] = column; });
        var lastRow = historyValues[historyValues.length - 1];
        lastPeriod = String(lastRow[historyIndex.period] || "").trim();
        lastNewWater = Number(lastRow[historyIndex.newWater]);
      }
      if (!isFinite(lastNewWater) || lastNewWater < 0) {
        return jsonOutput({
          ok: false,
          errors: [{ code: "invalid_payload", houseId: id, message: "Invalid last water value for " + id }]
        });
      }

      houses.push({
        houseId: id,
        houseName: house.houseName,
        baseRent: house.baseRent,
        waterUnitPrice: house.waterUnitPrice,
        aliases: house.aliases,
        lastPeriod: lastPeriod,
        lastNewWater: lastNewWater
      });
    }

    if (e && e.parameter && e.parameter.action === "mapHouse") {
      return jsonOutput(mapHouseNameToHouse(e.parameter.name, houses));
    }

    return jsonOutput({ ok: true, waterUnitPrice: waterUnitPrice, houses: houses });
  } catch (error) {
    return jsonOutput({
      ok: false,
      errors: [{ code: "write_failure", message: String(error && error.message ? error.message : error) }]
    });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var period = String(body.period || "").trim();
    if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(period)) {
      return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
        errors: [{ code: "invalid_payload", message: "Period must use MM/YYYY" }] });
    }
    if (!Array.isArray(body.houses) || body.houses.length !== 8) {
      return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
        errors: [{ code: "missing_house", message: "Exactly 8 house records are required" }] });
    }

    var seen = {};
    for (var i = 0; i < body.houses.length; i++) {
      var house = body.houses[i];
      if (!house || HOUSE_IDS.indexOf(house.houseId) === -1) {
        return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
          errors: [{ code: "invalid_payload", message: "Invalid or missing houseId" }] });
      }
      if (seen[house.houseId]) {
        return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
          errors: [{ code: "invalid_payload", houseId: house.houseId, message: "Duplicate houseId" }] });
      }
      seen[house.houseId] = true;
      if (typeof house.houseName !== "string" || !house.houseName.trim()) {
        return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
          errors: [{ code: "invalid_payload", houseId: house.houseId, message: "Invalid houseName" }] });
      }
      var numericFields = ["baseRent", "elecCost", "oldWater", "newWater", "waterUsed", "waterUnitPrice", "waterCost", "totalCost"];
      for (var n = 0; n < numericFields.length; n++) {
        var value = house[numericFields[n]];
        if (typeof value !== "number" || !isFinite(value) || value < 0) {
          return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
            errors: [{ code: "invalid_payload", houseId: house.houseId, message: "Invalid " + numericFields[n] }] });
        }
      }
      var expectedWaterUsed = house.newWater - house.oldWater;
      var expectedWaterCost = expectedWaterUsed * house.waterUnitPrice;
      var expectedTotalCost = house.baseRent + house.elecCost + expectedWaterCost;
      if (!valuesMatch(house.waterUsed, expectedWaterUsed) ||
          !valuesMatch(house.waterCost, expectedWaterCost) ||
          !valuesMatch(house.totalCost, expectedTotalCost)) {
        return jsonOutput({ ok: false, savedCount: 0, updatedPeriod: period,
          errors: [{ code: "invalid_payload", houseId: house.houseId, message: "Billing totals do not match the submitted readings and rates" }] });
      }
    }

    var savedCount = 0;
    var errors = [];
    for (var h = 0; h < HOUSE_IDS.length; h++) {
      var houseId = HOUSE_IDS[h];
      var record = body.houses.filter(function (item) { return item.houseId === houseId; })[0];
      try {
        var sheet = SpreadsheetApp.getActiveSpreadsheet();
        var historySheet = sheet.getSheetByName(houseId);
        if (!historySheet) throw new Error("Missing history tab " + houseId);

        if (historySheet.getLastRow() === 0) {
          historySheet.appendRow(HISTORY_HEADERS);
        } else {
          var headerValues = historySheet.getRange(1, 1, 1, HISTORY_HEADERS.length).getValues()[0];
          if (headerValues.join("|") !== HISTORY_HEADERS.join("|")) {
            historySheet.getRange(1, 1, 1, HISTORY_HEADERS.length).setValues([HISTORY_HEADERS]);
          }
        }

        var values = historySheet.getDataRange().getValues();
        var rowToUpdate = -1;
        for (var r = 1; r < values.length; r++) {
          if (String(values[r][0] || "").trim() === period) {
            rowToUpdate = r + 1;
            break;
          }
        }

        var newRow = [
          period,
          Number(record.baseRent),
          Number(record.elecCost),
          Number(record.oldWater),
          Number(record.newWater),
          Number(record.waterUsed),
          Number(record.waterUnitPrice),
          Number(record.waterCost),
          Number(record.totalCost)
        ];

        if (rowToUpdate !== -1) {
          historySheet.getRange(rowToUpdate, 1, 1, newRow.length).setValues([newRow]);
        } else {
          historySheet.appendRow(newRow);
        }
        savedCount++;
      } catch (error) {
        errors.push({
          code: "write_failure",
          houseId: houseId,
          message: String(error && error.message ? error.message : error)
        });
      }
    }

    return jsonOutput({
      ok: savedCount === 8 && errors.length === 0,
      savedCount: savedCount,
      updatedPeriod: period,
      errors: errors
    });
  } catch (error) {
    return jsonOutput({
      ok: false,
      savedCount: 0,
      updatedPeriod: "",
      errors: [{
        code: "invalid_payload",
        message: String(error && error.message ? error.message : error)
      }]
    });
  }
}
