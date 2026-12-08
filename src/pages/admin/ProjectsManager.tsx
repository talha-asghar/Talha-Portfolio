import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Pencil, Trash2, ImagePlus, X as XIcon, Loader2, Film } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useToast } from '../../context/ToastContext';
import type { Project, ProjectInput } from '../../types';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';

const GITHUB_TOKEN = import.meta.env.VITE_GITHUB_TOKEN as string;
const GITHUB_OWNER = 'talha-asghar';
const GITHUB_REPO = 'Talha-Portfolio';
const JSON_FILE_PATH = 'src/data/projects.json';
const IMAGE_TARGET_FOLDER = 'public/assets/images/projects';
const VIDEO_TARGET_FOLDER = 'public/assets/videos';
// GitHub rejects files over 100 MB, and the browser has to base64 the whole file in memory.
const MAX_VIDEO_MB = 50;
const MAX_EXTRA_VIDEOS = 5;
const GITHUB_API_BASE = 'https://api.github.com/repos';

const EMPTY: ProjectInput = {
  title: '', description: '', tech_stack: [], images: [], video_url: '', videos: [], year: '', role: '', summary: '',
  category: 'Web', live_url: '', code_url: '', sort_order: 0,
};

const inputCls = 'field';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-ink-soft mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function base64EncodeUnicode(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

function base64DecodeUnicode(base64: string) {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function sanitizeFileName(name: string) {
  return name.trim().replace(/[^a-zA-Z0-9._-]+/g, '-');
}

export default function ProjectsManager() {
  const { projects } = usePortfolio();
  const { showToast } = useToast();
  const [localProjects, setLocalProjects] = useState<Project[]>(projects);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectInput>(EMPTY);
  const [techInput, setTechInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [videoUploading, setVideoUploading] = useState<'cover' | 'extra' | null>(null);
  const [extraVideoUrlInput, setExtraVideoUrlInput] = useState('');

  useEffect(() => {
    setLocalProjects(projects);
  }, [projects]);

  const ensureToken = () => {
    if (!GITHUB_TOKEN) {
      throw new Error('GitHub token is required. Set VITE_GITHUB_TOKEN in your environment.');
    }
  };

  const githubHeaders = () => ({
    Authorization: `token ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  });

  const fetchProjectsJson = async () => {
    ensureToken();
    const response = await fetch(`${GITHUB_API_BASE}/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${JSON_FILE_PATH}`, {
      method: 'GET',
      headers: githubHeaders(),
    });
    if (!response.ok) {
      throw new Error('Unable to fetch repository project data.');
    }
    const payload = await response.json();
    const content = payload.content?.replace(/\n/g, '');
    if (!content || !payload.sha) {
      throw new Error('Invalid GitHub response for projects JSON.');
    }
    const projectsArray = JSON.parse(base64DecodeUnicode(content)) as Project[];
    return { projectsArray, sha: payload.sha as string };
  };

  const updateProjectsJson = async (projectsArray: Project[]) => {
    ensureToken();
    const json = JSON.stringify(projectsArray, null, 2);
    const encoded = base64EncodeUnicode(json);
    const { sha } = await fetchProjectsJson();

    const response = await fetch(`${GITHUB_API_BASE}/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${JSON_FILE_PATH}`, {
      method: 'PUT',
      headers: githubHeaders(),
      body: JSON.stringify({
        message: `Update projects.json via admin panel`,
        content: encoded,
        sha,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to commit updated projects JSON to GitHub.');
    }
    return response.json();
  };

  const uploadFilesToGithub = async (files: File[], targetFolder: string, kind: string) => {
    ensureToken();
    const uploadedPaths: string[] = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const fileContent = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const commaIndex = result.indexOf(',');
          resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const filename = `${Date.now()}-${index}-${sanitizeFileName(file.name)}`;
      const uploadUrl = `${GITHUB_API_BASE}/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${targetFolder}/${encodeURIComponent(filename)}`;
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: githubHeaders(),
        body: JSON.stringify({
          message: `Upload project ${kind} ${filename}`,
          content: fileContent,
        }),
      });
      if (!response.ok) {
        throw new Error(`${kind} upload failed for ${file.name}`);
      }
      uploadedPaths.push(`/${targetFolder.replace(/^public\//, '')}/${filename}`);
    }
    return uploadedPaths;
  };

  const openAdd = () => { setEditing(null); setForm(EMPTY); setTechInput(''); setImageUrlInput(''); setModalOpen(true); };
  const openEdit = (p: Project) => { setEditing(p); setForm({ ...p, videos: p.videos ?? [] }); setTechInput(''); setImageUrlInput(''); setModalOpen(true); };

  const addTech = () => {
    const t = techInput.trim();
    if (t && !form.tech_stack.includes(t)) {
      setForm((f) => ({ ...f, tech_stack: [...f.tech_stack, t] }));
      setTechInput('');
    }
  };

  const removeTech = (t: string) => setForm((f) => ({ ...f, tech_stack: f.tech_stack.filter((x) => x !== t) }));

  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (url && form.images.length < 10 && !form.images.includes(url)) {
      setForm((f) => ({ ...f, images: [...f.images, url] }));
      setImageUrlInput('');
    }
  };

  const removeImage = (url: string) => setForm((f) => ({ ...f, images: f.images.filter((x) => x !== url) }));

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 10 - form.images.length);
    if (!files.length) return;
    setUploading(true);
    try {
      const newPaths = await uploadFilesToGithub(files, IMAGE_TARGET_FOLDER, 'image');
      setForm((f) => ({ ...f, images: [...f.images, ...newPaths] }));
      showToast('Images uploaded to GitHub successfully');
    } catch (error) {
      showToast('Failed to upload images. Please try again.', 'error');
      console.error(error);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const extraVideos = form.videos ?? [];

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'extra') => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      showToast(`Video is ${(file.size / 1024 / 1024).toFixed(0)} MB. Please compress it under ${MAX_VIDEO_MB} MB first.`, 'error');
      return;
    }
    setVideoUploading(target);
    try {
      const [path] = await uploadFilesToGithub([file], VIDEO_TARGET_FOLDER, 'video');
      if (target === 'cover') {
        setForm((f) => ({ ...f, video_url: path }));
      } else {
        setForm((f) => ({ ...f, videos: [...(f.videos ?? []), path] }));
      }
      showToast('Video uploaded to GitHub successfully');
    } catch (error) {
      showToast('Failed to upload video. Please try again.', 'error');
      console.error(error);
    } finally {
      setVideoUploading(null);
    }
  };

  const addExtraVideoUrl = () => {
    const url = extraVideoUrlInput.trim();
    if (url && extraVideos.length < MAX_EXTRA_VIDEOS && !extraVideos.includes(url)) {
      setForm((f) => ({ ...f, videos: [...(f.videos ?? []), url] }));
      setExtraVideoUrlInput('');
    }
  };

  const removeExtraVideo = (url: string) => setForm((f) => ({ ...f, videos: (f.videos ?? []).filter((x) => x !== url) }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { projectsArray } = await fetchProjectsJson();
      let updatedProjects: Project[];

      if (editing) {
        updatedProjects = projectsArray.map((item) => (item.id === editing.id ? { ...item, ...form } : item));
      } else {
        const newProject: Project = {
          id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          ...form,
        };
        updatedProjects = [...projectsArray, newProject];
      }

      updatedProjects = updatedProjects.sort((a, b) => a.sort_order - b.sort_order);
      await updateProjectsJson(updatedProjects);
      setLocalProjects(updatedProjects);
      showToast(editing ? 'Project updated successfully' : 'Project added successfully');
      setModalOpen(false);
    } catch (error) {
      showToast('Failed to commit project changes. Please try again.', 'error');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      const { projectsArray } = await fetchProjectsJson();
      const updatedProjects = projectsArray.filter((project) => project.id !== deleteId).sort((a, b) => a.sort_order - b.sort_order);
      await updateProjectsJson(updatedProjects);
      setLocalProjects(updatedProjects);
      showToast('Project deleted', 'error');
      setDeleteId(null);
    } catch (error) {
      showToast('Failed to delete project.', 'error');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-muted">{localProjects.length} projects</p>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink text-page text-sm font-medium hover:shadow-glow transition-all">
          <Plus className="w-4 h-4" /> Add Project
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {localProjects.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="glass rounded-2xl overflow-hidden hover:shadow-glow transition-shadow">
            <div className="h-32 overflow-hidden bg-white/60">
              {p.video_url ? (
                <video src={p.video_url} poster={p.images?.[0]} muted loop playsInline preload="metadata" className="w-full h-full object-cover" />
              ) : p.images?.[0] ? (
                <img src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-ink-soft"><ImagePlus className="w-8 h-8" /></div>
              )}
            </div>
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-ink truncate">{p.title}</h3>
                  <span className="text-xs text-orchid-600 font-medium">{p.category}</span>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => openEdit(p)} className="w-8 h-8 rounded-lg glass flex items-center justify-center text-muted hover:text-orchid-600 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setDeleteId(p.id)} className="w-8 h-8 rounded-lg glass flex items-center justify-center text-muted hover:text-rose-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <p className="text-xs text-muted mt-2 line-clamp-2">{p.description}</p>
              <div className="flex flex-wrap gap-1 mt-3">
                {p.tech_stack?.slice(0, 4).map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded text-[10px]  bg-orchid-50 text-orchid-600">{t}</span>
                ))}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Project' : 'Add Project'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title">
            <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Description">
            <textarea required rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className={`${inputCls} resize-none`} />
          </Field>
          <Field label="Short summary for the project ring (about 3 sentences, optional)">
            <textarea rows={3} value={form.summary ?? ''} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} className={`${inputCls} resize-none`} placeholder="Falls back to the description when empty" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Year"><input value={form.year ?? ''} onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))} className={inputCls} placeholder="2026" /></Field>
            <Field label="Role"><input value={form.role ?? ''} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className={inputCls} placeholder="Full-Stack Developer" /></Field>
          </div>
          <Field label="Tech Stack (Enter to add)">
            <div className="flex gap-2">
              <input value={techInput} onChange={(e) => setTechInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTech(); } }} className={inputCls} placeholder="e.g. React" />
              <button type="button" onClick={addTech} className="px-3 rounded-xl glass text-sm font-medium text-ink-soft">Add</button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {form.tech_stack.map((t) => (
                <span key={t} className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs  bg-orchid-50 text-orchid-600 border border-orchid-200">
                  {t} <button type="button" onClick={() => removeTech(t)} className="hover:text-rose-500"><XIcon className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
          </Field>

          <Field label={`Images (${form.images.length}/10)`}>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input value={imageUrlInput} onChange={(e) => setImageUrlInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addImageUrl(); } }} className={inputCls} placeholder="https://..." />
                <button type="button" onClick={addImageUrl} className="px-3 rounded-xl glass text-sm font-medium text-ink-soft shrink-0">Add</button>
              </div>
              <div>
                <input ref={fileRef} type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" id="proj-imgs" />
                <label htmlFor="proj-imgs" className={`flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border-2 border-dashed border-rail text-muted text-sm cursor-pointer hover:border-orchid-400 hover:text-orchid-600 transition-colors ${uploading ? 'opacity-70 cursor-wait' : ''}`}>
                  {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</> : <><ImagePlus className="w-4 h-4" /> Upload local images</>}
                </label>
              </div>
              {form.images.length > 0 && (
                <div className="grid grid-cols-4 gap-2 mt-2">
                  {form.images.map((url, i) => (
                    <div key={i} className="relative group rounded-lg overflow-hidden h-16 bg-white/60">
                      <img src={url} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      <button type="button" onClick={() => removeImage(url)} className="absolute inset-0 flex items-center justify-center bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity">
                        <XIcon className="w-4 h-4 text-ink" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>

          <Field label="Cover Video (shown on the card and at the top of the project page)">
            <div className="space-y-2">
              <input
                value={form.video_url ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, video_url: e.target.value }))}
                className={inputCls}
                placeholder="/assets/videos/your-project.mp4"
              />
              <input type="file" accept="video/mp4,video/webm" onChange={(e) => handleVideoUpload(e, 'cover')} className="hidden" id="proj-cover-video" />
              <label htmlFor="proj-cover-video" className={`flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border-2 border-dashed border-rail text-muted text-sm cursor-pointer hover:border-orchid-400 hover:text-orchid-600 transition-colors ${videoUploading ? 'opacity-70 pointer-events-none' : ''}`}>
                {videoUploading === 'cover' ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading video...</> : <><Film className="w-4 h-4" /> Upload cover video (MP4, max {MAX_VIDEO_MB} MB)</>}
              </label>
              {form.video_url && (
                <div className="relative rounded-xl overflow-hidden bg-black">
                  <video src={form.video_url} muted controls playsInline preload="metadata" className="w-full max-h-48 object-contain" />
                  <button type="button" onClick={() => setForm((f) => ({ ...f, video_url: '' }))} aria-label="Remove cover video"
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-ink/60 flex items-center justify-center text-page hover:text-rose-500">
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </Field>

          <Field label={`More Videos (${extraVideos.length}/${MAX_EXTRA_VIDEOS}), shown on the project page`}>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input value={extraVideoUrlInput} onChange={(e) => setExtraVideoUrlInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtraVideoUrl(); } }} className={inputCls} placeholder="/assets/videos/another-video.mp4" />
                <button type="button" onClick={addExtraVideoUrl} className="px-3 rounded-xl glass text-sm font-medium text-ink-soft shrink-0">Add</button>
              </div>
              {extraVideos.length < MAX_EXTRA_VIDEOS && (
                <>
                  <input type="file" accept="video/mp4,video/webm" onChange={(e) => handleVideoUpload(e, 'extra')} className="hidden" id="proj-extra-video" />
                  <label htmlFor="proj-extra-video" className={`flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border-2 border-dashed border-rail text-muted text-sm cursor-pointer hover:border-orchid-400 hover:text-orchid-600 transition-colors ${videoUploading ? 'opacity-70 pointer-events-none' : ''}`}>
                    {videoUploading === 'extra' ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading video...</> : <><Film className="w-4 h-4" /> Upload another video</>}
                  </label>
                </>
              )}
              {extraVideos.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {extraVideos.map((url) => (
                    <div key={url} className="relative rounded-lg overflow-hidden bg-black h-24">
                      <video src={url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => removeExtraVideo(url)} aria-label="Remove video"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-ink/60 flex items-center justify-center text-page hover:text-rose-500">
                        <XIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={inputCls} /></Field>
            <Field label="Sort Order"><input type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))} className={inputCls} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Live URL"><input value={form.live_url ?? ''} onChange={(e) => setForm((f) => ({ ...f, live_url: e.target.value }))} className={inputCls} /></Field>
            <Field label="Code URL"><input value={form.code_url ?? ''} onChange={(e) => setForm((f) => ({ ...f, code_url: e.target.value }))} className={inputCls} /></Field>
          </div>
          <button type="submit" disabled={saving || uploading || videoUploading !== null} className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-ink text-page font-medium hover:shadow-glow transition-all disabled:opacity-60">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Committing changes...</> : editing ? 'Save Changes' : 'Add Project'}
          </button>
        </form>
    </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete Project?" message="This action cannot be undone. The project will be permanently removed." onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
