/**
 * Run setupHouseRentalSheet() once from a standalone Apps Script project.
 * It creates a NEW Google Spreadsheet and returns its URL in the execution log.
 */

var SETUP_CONFIG = {
  sheetName: "House Rental Management",
  baselinePeriod: "10/2026",
  baseRent: 3000000,
  waterUnitPrice: 15000,
  initialNewWater: 0
};

var SETUP_HOUSE_IDS = [
  "House 1",
  "House 2",
  "House 3",
  "House 4",
  "House 5",
  "House 6",
  "House 7",
  "House 8"
];

var SETUP_HOUSE_NAMES = [
  "Linh",
  "Binh",
  "Nghia",
  "Minh",
  "Canh",
  "Huong",
  "Khiem",
  "Tuyet"
];

var SETUP_CONFIG_HEADERS = [
  "houseId",
  "houseName",
  "baseRent",
  "waterUnitPrice",
  "aliasNames"
];

var SETUP_HISTORY_HEADERS = [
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

function setupHouseRentalSheet() {
  var spreadsheet = SpreadsheetApp.create(SETUP_CONFIG.sheetName);
  var configSheet = spreadsheet.getActiveSheet();
  configSheet.setName("Config");

  var configRows = [SETUP_CONFIG_HEADERS];
  for (var i = 0; i < SETUP_HOUSE_IDS.length; i++) {
    var houseName = SETUP_HOUSE_NAMES[i];
    var aliasNames = houseName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    configRows.push([
      SETUP_HOUSE_IDS[i],
      houseName,
      SETUP_CONFIG_BASE_RENT(),
      SETUP_CONFIG_WATER_UNIT_PRICE(),
      aliasNames
    ]);
  }

  configSheet
    .getRange(1, 1, configRows.length, SETUP_CONFIG_HEADERS.length)
    .setValues(configRows);
  configSheet.setFrozenRows(1);
  configSheet.autoResizeColumns(1, SETUP_CONFIG_HEADERS.length);

  for (var h = 0; h < SETUP_HOUSE_IDS.length; h++) {
    var historySheet = spreadsheet.insertSheet(SETUP_HOUSE_IDS[h]);
    var newWater = SETUP_CONFIG.initialNewWater;
    var baselineRow = [
      SETUP_CONFIG.baselinePeriod,
      SETUP_CONFIG_BASE_RENT(),
      0,
      newWater,
      newWater,
      0,
      SETUP_CONFIG_WATER_UNIT_PRICE(),
      0,
      SETUP_CONFIG_BASE_RENT()
    ];

    historySheet
      .getRange(1, 1, 1, SETUP_HISTORY_HEADERS.length)
      .setValues([SETUP_HISTORY_HEADERS]);
    historySheet
      .getRange(2, 1, 1, SETUP_HISTORY_HEADERS.length)
      .setValues([baselineRow]);
    historySheet.setFrozenRows(1);
    historySheet.autoResizeColumns(1, SETUP_HISTORY_HEADERS.length);
  }

  Logger.log("Created spreadsheet: " + spreadsheet.getUrl());
  Logger.log("Spreadsheet ID: " + spreadsheet.getId());
  return spreadsheet.getUrl();
}

function SETUP_CONFIG_BASE_RENT() {
  return SETUP_CONFIG.baseRent;
}

function SETUP_CONFIG_WATER_UNIT_PRICE() {
  return SETUP_CONFIG.waterUnitPrice;
}
