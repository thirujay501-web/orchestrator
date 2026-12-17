import RPGWorldClient from "./world-client";

export const metadata = {
  title: "The Shattered Vale | Orchestrator Game Studio",
  description: "A persistent-ready 3D fantasy RPG prototype with AI NPCs and live multiplayer presence.",
};

export default function RPGWorldPage() {
  return <RPGWorldClient />;
}
