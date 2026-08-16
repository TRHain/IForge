import type { ComponentType } from 'react';
import { TokenizerVisualizer } from './TokenizerVisualizer';
import { EmbeddingExplorer } from './EmbeddingExplorer';
import { TemperatureLab } from './TemperatureLab';
import { ContextWindowMeter } from './ContextWindowMeter';
import { SystemPromptLab } from './SystemPromptLab';
import { SemanticSearchBuilder } from './SemanticSearchBuilder';
import { TerminalSandboxExperiment } from './TerminalSandboxExperiment';
import { ChatWorkspace } from '../workspace/ChatWorkspace';

export const EXPERIMENTS: Record<string, ComponentType<any>> = {
  'tokenizer-visualizer': TokenizerVisualizer,
  'embedding-explorer': EmbeddingExplorer,
  'temperature-lab': TemperatureLab,
  'context-window-meter': ContextWindowMeter,
  'system-prompt-lab': SystemPromptLab,
  'semantic-search-builder': SemanticSearchBuilder,
  'terminal-sandbox': TerminalSandboxExperiment,
  'model-workspace-embed': () => <ChatWorkspace compact />,
};
