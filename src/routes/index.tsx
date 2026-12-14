import { createFileRoute } from "@tanstack/react-router";
import { AurelianApp } from "@/components/aurelian-app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <AurelianApp />;
}
