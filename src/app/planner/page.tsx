import { redirect } from 'next/navigation';

/** The demo planner moved to /demo; keeps old links working. */
export default function LegacyPlannerPage() {
  redirect('/demo');
}
