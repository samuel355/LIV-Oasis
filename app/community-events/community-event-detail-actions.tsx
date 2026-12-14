"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ConfirmDialog from "@/app/components/confirm-dialog";
import TableActionMenu from "@/app/components/table-action-menu";

export default function CommunityEventDetailActions({
  eventId,
  canEdit,
  canAdmin,
}: {
  eventId: string;
  canEdit: boolean;
  canAdmin: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    const response = await fetch(
      `/api/community-events?id=${encodeURIComponent(eventId)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      router.push("/community-events");
      router.refresh();
    } else {
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  return (
    <>
      <TableActionMenu
        actions={[
          ...(canEdit
            ? [
                {
                  label: "Edit",
                  href: `/community-events?edit=${encodeURIComponent(eventId)}`,
                },
              ]
            : []),
          ...(canAdmin
            ? [
                { label: "Print", onSelect: () => window.print() },
                {
                  label: "Delete",
                  danger: true,
                  onSelect: () => setConfirmOpen(true),
                },
              ]
            : []),
        ]}
        compact
      />
      <ConfirmDialog
        open={confirmOpen}
        title="Delete blog post?"
        message="This community blog post will be permanently deleted."
        onCancel={() => setConfirmOpen(false)}
        onConfirm={remove}
        busy={deleting}
      />
    </>
  );
}
