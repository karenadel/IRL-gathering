import AdminLayout from "../../admin/layouts/AdminLayout";
import {
  getModeratorPageMeta,
  moderatorNavItems,
  moderatorWorkspaceLabel,
} from "../config/ModeratorSidebar";

/**
 * The moderator workspace reuses the admin shell (sidebar, topbar, footer and
 * content spacing) with moderator navigation and page metadata.
 */
function ModeratorLayout() {
  return (
    <AdminLayout
      navItems={moderatorNavItems}
      workspaceLabel={moderatorWorkspaceLabel}
      getPageMeta={getModeratorPageMeta}
    />
  );
}

export default ModeratorLayout;
