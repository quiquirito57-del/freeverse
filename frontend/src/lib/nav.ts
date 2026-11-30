import { Home, Hammer, Image, Box, AudioLines, Clapperboard, Code2, FolderKanban, Library, Cpu, Settings, type LucideIcon } from "lucide-react";
export type PageId = "home" | "agents" | "buildzero" | "image" | "3d" | "audio" | "video" | "code" | "projects" | "assets" | "models" | "settings";
export interface NavItem { id: PageId; label: string; icon: LucideIcon; milestone?: number; blurb?: string }
export const NAV: NavItem[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "agents", label: "Agent Desk", icon: FolderKanban, blurb: "Project tasks, local AI workers, and browser handoffs." },
  { id: "buildzero", label: "BuildZero", icon: Hammer, milestone: 3, blurb: "AI application builder: spec → files → live preview." },
  { id: "image", label: "Image Studio", icon: Image, milestone: 4, blurb: "Text-to-image and editing through a local ComfyUI." },
  { id: "3d", label: "3D Studio", icon: Box, milestone: 5, blurb: "Three.js viewport, scene editing, Blender integration." },
  { id: "audio", label: "Audio Studio", icon: AudioLines, milestone: 6, blurb: "Whisper transcription and Piper speech synthesis." },
  { id: "video", label: "Video Studio", icon: Clapperboard, milestone: 7, blurb: "Timeline editing and export powered by FFmpeg." },
  { id: "code", label: "Code Studio", icon: Code2, milestone: 8, blurb: "Monaco editor, terminal, Git and a local coding assistant." },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "assets", label: "Asset Library", icon: Library, milestone: 3, blurb: "Shared assets across every workspace." },
  { id: "models", label: "Model Manager", icon: Cpu },
  { id: "settings", label: "Settings", icon: Settings },
];
