import { useState, type FormEvent } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HumButton } from "@/components/app/HumButton";
import { ApiError, createAgent } from "@/lib/api";
import { addSession } from "@/lib/sessionStore";
import { useNavigate } from "react-router-dom";

interface NewAgentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewAgentModal({ open, onOpenChange }: NewAgentModalProps) {
  const [name, setName] = useState("");
  const [workingDirectory, setWorkingDirectory] = useState("");
  const [modelAlias, setModelAlias] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  function reset() {
    setName("");
    setWorkingDirectory("");
    setModelAlias("");
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !workingDirectory.trim() || !modelAlias.trim()) {
      setError("All three fields are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { agent_id } = await createAgent({
        name: name.trim(),
        working_directory: workingDirectory.trim(),
        model_alias: modelAlias.trim(),
      });
      addSession({
        agentId: agent_id,
        name: name.trim(),
        workingDirectory: workingDirectory.trim(),
        modelAlias: modelAlias.trim(),
        createdAt: new Date().toISOString(),
      });
      reset();
      onOpenChange(false);
      navigate(`/?session=${agent_id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError(err.message || "That working directory is outside the allowlisted projects root.");
      } else {
        setError("Couldn't reach the backend. Is it running?");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New agent</DialogTitle>
          <DialogDescription>
            Spawns a real <code>claude</code> CLI session in a server-side PTY.
          </DialogDescription>
        </DialogHeader>
        <form className="agent-form" onSubmit={handleSubmit}>
          <div className="agent-form__field">
            <Label htmlFor="agent-name">Name</Label>
            <Input
              id="agent-name"
              placeholder="backend-fix"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="agent-form__field">
            <Label htmlFor="agent-dir">Working directory</Label>
            <Input
              id="agent-dir"
              placeholder="/absolute/path/inside/PROJECTS_ROOT"
              value={workingDirectory}
              onChange={(e) => setWorkingDirectory(e.target.value)}
            />
            <p className="agent-form__helper">Must resolve inside the server's allowlisted projects root.</p>
          </div>
          <div className="agent-form__field">
            <Label htmlFor="agent-model">Model alias</Label>
            <Input
              id="agent-model"
              placeholder="claude-deepseek"
              value={modelAlias}
              onChange={(e) => setModelAlias(e.target.value)}
            />
            <p className="agent-form__helper">Not validated against a provider list in v1 — any non-empty string works.</p>
          </div>
          {error ? <p className="agent-form__helper agent-form__error" role="alert">{error}</p> : null}
          <div className="agent-form__actions">
            <HumButton type="button" humStyle="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </HumButton>
            <HumButton type="submit" loading={submitting}>
              Create
            </HumButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
