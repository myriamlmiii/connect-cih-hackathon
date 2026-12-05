"use client";
/**
 * Opens a named demo moment from the link: …/#declaration, #passport, #console …
 * The state is rebuilt from scratch (same numbers every time) and Khlass is unlocked, so a person
 * or another agent can land on any screen directly.
 */
import { useEffect } from "react";

import { api } from "@/lib/api";
import { useNav } from "@/lib/nav";
import { triggerRefresh } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { SCENES } from "@/lib/engine";

export const SCENE_NAMES = SCENES.map((s) => s.name);

export function useOpenScene() {
  const { replace } = useNav();
  const { setToken } = useSession();
  return async (name: string) => {
    const r = await api.scene(name);
    setToken(r.token);
    replace(r.path);
    triggerRefresh();
  };
}

export function SceneRunner() {
  const open = useOpenScene();
  useEffect(() => {
    const run = () => {
      const name = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      if (SCENE_NAMES.includes(name)) void open(name);
    };
    run();
    window.addEventListener("hashchange", run);
    return () => window.removeEventListener("hashchange", run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
