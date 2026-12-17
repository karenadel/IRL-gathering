import AdminLayout from "../../admin/layouts/AdminLayout";
import {
  moderatorNavItems,
  moderatorWorkspaceLabel,
} from "../config/ModeratorSidebar";

/**
 * The moderator workspace reuses the admin shell (sidebar, floating toolbar,
 * footer and content spacing) with moderator navigation.
 */
function ModeratorLayout() {
  return (
    <AdminLayout
      navItems={moderatorNavItems}
      workspaceLabel={moderatorWorkspaceLabel}
    />
  );
}

export default ModeratorLayout;
