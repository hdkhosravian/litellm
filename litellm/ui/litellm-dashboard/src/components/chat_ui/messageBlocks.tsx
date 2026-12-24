import type { Components } from "react-markdown";

// A single reply can switch languages between paragraphs or list items.
export const messageBlocks = {
  p: ({ node: _node, ...props }) => <p dir="auto" className="text-start" {...props} />,
  li: ({ node: _node, ...props }) => <li dir="auto" className="text-start" {...props} />,
  blockquote: ({ node: _node, ...props }) => <blockquote dir="auto" className="text-start" {...props} />,
  pre: ({ node: _node, ...props }) => <pre dir="ltr" style={{ overflowX: "auto", maxWidth: "100%" }} {...props} />,
} satisfies Components;
