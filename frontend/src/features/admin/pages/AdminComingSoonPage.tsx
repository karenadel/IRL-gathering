import { useLocation } from "react-router-dom";

import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import AdminPageHeader from "../components/AdminPageHeader";
import { getAdminPageMeta } from "../config/AdminSidebar";

import "./admin-pages.css";

function AdminComingSoonPage() {
  const location = useLocation();
  const page = getAdminPageMeta(location.pathname);

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={page.title}
        description={page.description}
      />

      <div className="admin-coming-soon">
        <span className="admin-coming-soon__icon" aria-hidden="true">
          <SidebarIcon name={page.icon} />
        </span>
        <span className="admin-coming-soon__eyebrow">Coming soon</span>
        <h2>{page.title}</h2>
        <p>
          This section is established in the admin navigation. Its features
          will be added in a later phase.
        </p>
      </div>
    </section>
  );
}

export default AdminComingSoonPage;
