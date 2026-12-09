import React from 'react';
import { X } from 'lucide-react';
import { GitHubPublishConfig } from './sellerOsTypes';

export interface PublishSettingsModalProps {
  config: GitHubPublishConfig;
  onChange: React.Dispatch<React.SetStateAction<GitHubPublishConfig>>;
  onClose: () => void;
}

export const PublishSettingsModal: React.FC<PublishSettingsModalProps> = ({
  config,
  onChange,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0a0a0a] border border-[#242424] p-4 space-y-3 font-mono text-xs"
      >
        <div className="flex items-center justify-between border-b border-[#242424] pb-2">
          <span className="font-bold uppercase text-white">EDGE STATIC FEED &amp; GITHUB AUTO-COMMIT</span>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => onChange((c) => ({ ...c, enabled: e.target.checked }))}
          />
          <span>Enable GitHub Commit on 1-Click Publish</span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <input
            value={config.owner}
            onChange={(e) => onChange((c) => ({ ...c, owner: e.target.value }))}
            placeholder="Owner (handfilm)"
            className="bg-[#121212] border border-[#242424] px-2 py-1.5 text-white"
          />
          <input
            value={config.repo}
            onChange={(e) => onChange((c) => ({ ...c, repo: e.target.value }))}
            placeholder="Repo"
            className="bg-[#121212] border border-[#242424] px-2 py-1.5 text-white"
          />
          <input
            value={config.branch}
            onChange={(e) => onChange((c) => ({ ...c, branch: e.target.value }))}
            placeholder="Branch"
            className="bg-[#121212] border border-[#242424] px-2 py-1.5 text-white"
          />
          <input
            value={config.path}
            onChange={(e) => onChange((c) => ({ ...c, path: e.target.value }))}
            placeholder="File path"
            className="bg-[#121212] border border-[#242424] px-2 py-1.5 text-white"
          />
        </div>

        <label className="block text-[10px] text-zinc-400 uppercase">
          Optional GitHub Token (RAM only — or set GITHUB_TOKEN env var)
          <input
            type="password"
            value={config.sessionToken || ''}
            onChange={(e) => onChange((c) => ({ ...c, sessionToken: e.target.value }))}
            placeholder="ghp_... (never stored in browser storage)"
            className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white"
          />
        </label>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 bg-[#10b981] text-black font-bold uppercase cursor-pointer"
        >
          APPLY PUBLISH SETTINGS
        </button>
      </div>
    </div>
  );
};
