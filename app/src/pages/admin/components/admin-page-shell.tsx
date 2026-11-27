import type { FC, ReactNode } from "react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { AdminNav } from "./admin-nav";

interface AdminPageShellProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** Shared frame for every platform-admin page: header + admin sub-navigation + content. */
export const AdminPageShell: FC<AdminPageShellProps> = ({ title, description, actions, children }) => (
  <PageContainer>
    <div className="space-y-4">
      <PageHeader overline="Platform admin" title={title} description={description} actions={actions} documentTitle={`Admin · ${title}`} />
      <AdminNav />
    </div>
    {children}
  </PageContainer>
);
