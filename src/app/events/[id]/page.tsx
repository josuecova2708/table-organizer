import { PlannerWorkspace } from '@/components/planner/PlannerWorkspace';

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Access is checked by the API on every load and save (404 for events that aren't yours).
  return <PlannerWorkspace key={id} source={{ kind: 'event', eventId: id }} />;
}
