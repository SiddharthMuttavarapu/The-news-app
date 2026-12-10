import { notFound } from "next/navigation";
import { getPublicEventBySlug } from "@/lib/data";
import { EventThreadClient } from "@/components/EventThreadClient";

export const dynamic = "force-dynamic";

interface EventPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string }>;
}

export default async function EventThreadPage({
  params,
  searchParams,
}: EventPageProps) {
  const { slug } = await params;
  const { view } = await searchParams;

  const event = await getPublicEventBySlug(slug);
  if (!event) {
    notFound();
  }

  return (
    <EventThreadClient
      event={event}
      initialViewRecap={view === "recap"}
    />
  );
}

