// Simple AST walker that replaces @babel/traverse
// We only need to visit JSXOpeningElement nodes

type VisitorFn = (path: { node: any; parent: any }) => void;

interface Visitors {
  [key: string]: VisitorFn | { enter?: VisitorFn; exit?: VisitorFn };
}

function walkNode(node: any, parent: any, visitors: Visitors): void {
  if (!node || typeof node !== 'object') return;

  const nodeType = node.type;
  if (nodeType) {
    const visitor = visitors[nodeType];
    if (visitor) {
      if (typeof visitor === 'function') {
        visitor({ node, parent });
      } else if (visitor.enter) {
        visitor.enter({ node, parent });
      }
    }
  }

  // Walk all child properties
  for (const key of Object.keys(node)) {
    if (key === 'type' || key === 'loc' || key === 'start' || key === 'end') continue;
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        if (item && typeof item === 'object' && item.type) {
          walkNode(item, node, visitors);
        }
      }
    } else if (child && typeof child === 'object' && child.type) {
      walkNode(child, node, visitors);
    }
  }
}

export function walkAst(ast: any, visitors: Visitors): void {
  walkNode(ast, null, visitors);
}
