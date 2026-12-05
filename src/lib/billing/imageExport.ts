export function shouldIncludeBillImageNode(node: Node) {
  return !(node instanceof Element && node.hasAttribute("data-export-controls"));
}
