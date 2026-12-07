import { TodayView, type TodayData } from "@/components/today/today-view";
import { canManageWorkspace, requireOrganization } from "@/lib/auth";
import { redirectForAuthError } from "@/lib/auth-redirect";
import { getAppBaseUrl } from "@/lib/app-url";
import { importFeatureEnabled } from "@/lib/import/feature";
import { loadActivity, loadClientNotes, loadWaitingClients, loadWorkspaceOverview } from "@/lib/workspace-overview";

/** Hoje: a fila de quem está logado, o que está com os clientes e a semana. */
export default async function TodayPage() {
  let context;
  try {
    context = await requireOrganization();
  } catch (error) {
    redirectForAuthError(error);
  }
  const { user, membership, organization } = context;
  const canManage = canManageWorkspace(membership.role);
  const overview = await loadWorkspaceOverview(organization.id, user.id, canManage);
  const adjustIds = overview.posts.filter((post) => post.state === "adjust").map((post) => post.id);
  const [notes, waiting, activity] = await Promise.all([
    loadClientNotes(adjustIds),
    loadWaitingClients(overview),
    loadActivity(organization.id),
  ]);

  const data: TodayData = {
    userName: user.name ?? "",
    userId: user.id,
    canManage,
    aiImport: importFeatureEnabled(),
    clients: overview.clients,
    posts: overview.posts,
    needsYou: overview.needsYou,
    notes,
    waiting,
    activity,
    origin: getAppBaseUrl(),
  };

  return <TodayView data={data} />;
}
