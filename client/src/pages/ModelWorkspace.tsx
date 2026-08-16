import { ChatWorkspace } from '../components/workspace/ChatWorkspace';

export default function ModelWorkspace() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Model Workspace</h1>
        <p className="text-sm text-base-400">Chat, inspect the raw request/response, and watch resource usage in real time.</p>
      </div>
      <ChatWorkspace />
    </div>
  );
}
