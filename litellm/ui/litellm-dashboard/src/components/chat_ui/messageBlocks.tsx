import type { Components } from "react-markdown";

// A single reply can switch languages between headings, paragraphs or list items.
export const messageBlocks = {
  h1: ({ node: _node, ...props }) => <h1 dir="auto" className="text-start" {...props} />,
  h2: ({ node: _node, ...props }) => <h2 dir="auto" className="text-start" {...props} />,
  h3: ({ node: _node, ...props }) => <h3 dir="auto" className="text-start" {...props} />,
  h4: ({ node: _node, ...props }) => <h4 dir="auto" className="text-start" {...props} />,
  h5: ({ node: _node, ...props }) => <h5 dir="auto" className="text-start" {...props} />,
  h6: ({ node: _node, ...props }) => <h6 dir="auto" className="text-start" {...props} />,
  p: ({ node: _node, ...props }) => <p dir="auto" className="text-start" {...props} />,
  li: ({ node: _node, ...props }) => <li dir="auto" className="text-start" {...props} />,
  blockquote: ({ node: _node, ...props }) => <blockquote dir="auto" className="text-start" {...props} />,
  pre: ({ node: _node, ...props }) => <pre dir="ltr" style={{ overflowX: "auto", maxWidth: "100%" }} {...props} />,
} satisfies Components;
