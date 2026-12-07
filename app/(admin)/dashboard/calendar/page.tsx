import { AllCalendarView } from "@/components/calendar/all-calendar-view";
import { canManageWorkspace, requireOrganization } from "@/lib/auth";
import { redirectForAuthError } from "@/lib/auth-redirect";
import { loadWorkspaceOverview } from "@/lib/workspace-overview";

/** Calendário geral: as publicações de todos os clientes num mês só. */
export default async function AllCalendarPage() {
  let context;
  try {
    context = await requireOrganization();
  } catch (error) {
    redirectForAuthError(error);
  }
  const { user, membership, organization } = context;
  // Um ano para trás: dá para voltar meses sem pedir tudo de novo.
  const overview = await loadWorkspaceOverview(organization.id, user.id, canManageWorkspace(membership.role), 12);
  return <AllCalendarView clients={overview.clients} posts={overview.posts} />;
}
