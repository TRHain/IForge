// A small, deliberately fictional toolset for demo agent runs. Nothing
// here touches a real filesystem, network, or external service — agents
// built in iForge's Agent Lab operate on safe, sandboxed data only.

const FAKE_DOCS: Record<string, string> = {
  'refund-policy': 'Refunds are issued within 5 business days for orders under $500. Orders above $500 require manager approval.',
  'shipping-policy': 'Standard shipping takes 3-7 business days. Expedited shipping takes 1-2 business days for an additional fee.',
  'product-catalog': 'iForge Starter Kit ($49), iForge Pro Rack ($299), iForge Edge Node ($129).',
};

export interface ToolDef {
  name: string;
  description: string;
  run: (input: string) => Promise<string>;
}

export const AGENT_TOOLS: Record<string, ToolDef> = {
  search_docs: {
    name: 'search_docs',
    description: 'Search fictional internal documents by keyword. Input: a search term.',
    run: async (input) => {
      const hit = Object.entries(FAKE_DOCS).find(([k, v]) => k.includes(input.toLowerCase()) || v.toLowerCase().includes(input.toLowerCase()));
      return hit ? `[${hit[0]}]: ${hit[1]}` : 'No matching document found.';
    },
  },
  calculator: {
    name: 'calculator',
    description: 'Evaluate a simple arithmetic expression. Input: e.g. "12 * (3 + 4)".',
    run: async (input) => {
      if (!/^[\d\s+\-*/().]+$/.test(input)) return 'Error: only basic arithmetic is permitted.';
      try {
        // eslint-disable-next-line no-new-func
        const result = Function(`"use strict"; return (${input})`)();
        return String(result);
      } catch {
        return 'Error: could not evaluate expression.';
      }
    },
  },
  get_time: {
    name: 'get_time',
    description: 'Get the current date/time (sandbox clock). No input needed.',
    run: async () => new Date().toISOString(),
  },
};
