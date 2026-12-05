"use client";
import { ModeSwitch } from "@/components/story/mode-switch";
import { StoryStage } from "@/components/story/story-stage";

export default function StoryPage() {
  return <ModeSwitch><StoryStage /></ModeSwitch>;
}
