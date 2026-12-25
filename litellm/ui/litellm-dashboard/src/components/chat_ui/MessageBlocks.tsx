import type { Components } from "react-markdown";

// A single reply can switch languages between headings, paragraphs or list items.
const proseProps = { dir: "auto", className: "text-start" } as const;

export const messageBlocks = {
  h1: ({ node: _node, ...props }) => <h1 {...proseProps} {...props} />,
  h2: ({ node: _node, ...props }) => <h2 {...proseProps} {...props} />,
  h3: ({ node: _node, ...props }) => <h3 {...proseProps} {...props} />,
  h4: ({ node: _node, ...props }) => <h4 {...proseProps} {...props} />,
  h5: ({ node: _node, ...props }) => <h5 {...proseProps} {...props} />,
  h6: ({ node: _node, ...props }) => <h6 {...proseProps} {...props} />,
  p: ({ node: _node, ...props }) => <p {...proseProps} {...props} />,
  li: ({ node: _node, ...props }) => <li {...proseProps} {...props} />,
  blockquote: ({ node: _node, ...props }) => <blockquote {...proseProps} {...props} />,
  pre: ({ node: _node, ...props }) => <pre dir="ltr" style={{ overflowX: "auto", maxWidth: "100%" }} {...props} />,
} satisfies Components;
