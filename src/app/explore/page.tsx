import { getPublicClubs, getPublicEvents } from "@/lib/data";
import { ExploreArchiveClient } from "@/components/ExploreArchiveClient";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const [events, clubs] = await Promise.all([
    getPublicEvents(),
    getPublicClubs(),
  ]);

  return <ExploreArchiveClient events={events} clubs={clubs} />;
}

