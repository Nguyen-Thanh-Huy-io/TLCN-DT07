'use client';

import React from 'react';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { CmsContentPreviewModal } from '@/features/revisions/CmsContentPreviewModal';
import { useCmsAccess } from '@/services/auth/use-cms-access';
import {
  AUTHOR_DIRECTORY_LABELS,
  getAuthorContentTypeConfig,
} from './author-directory.constants';
import { AuthorDirectorySidebar } from './AuthorDirectorySidebar';
import { AuthorDirectoryContentList } from './AuthorDirectoryContentList';
import { useAuthorDirectory } from './useAuthorDirectory';

export function AuthorDirectoryView() {
  const access = useCmsAccess();
  const state = useAuthorDirectory();

  const deletingConfig = state.deletingItem
    ? getAuthorContentTypeConfig(state.deletingItem.type)
    : null;

  return (
    <div className="space-y-4">
      {state.directoryError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span>{state.directoryError}</span>
          <button
            type="button"
            onClick={() => void state.refreshAll()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            {AUTHOR_DIRECTORY_LABELS.RETRY_ACTION}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]">
        <AuthorDirectorySidebar
          authors={state.authors}
          selectedAuthorId={state.selectedAuthorId}
          currentUserId={access.user?.id}
          loading={state.directoryLoading}
          onSelectAuthor={state.handleSelectAuthor}
        />

        <AuthorDirectoryContentList
          selectedAuthorId={state.selectedAuthorId}
          selectedAuthor={state.selectedAuthor}
          activeType={state.activeType}
          statusFilter={state.statusFilter}
          searchInput={state.searchInput}
          items={state.items}
          itemsTotal={state.itemsTotal}
          page={state.page}
          totalPages={state.totalPages}
          loading={state.itemsLoading}
          error={state.itemsError}
          busyItemId={state.busyItemId}
          busyTrackId={state.busyTrackId}
          actor={access.user}
          can={access.can}
          onChangeType={state.handleChangeType}
          onChangeStatus={state.handleChangeStatusFilter}
          onChangeSearch={state.handleChangeSearch}
          onChangePage={state.setPage}
          onRetry={() => void state.refreshAll()}
          onOpenPreview={state.openCmsPreview}
          onOpenLessonPreview={state.openLessonPreview}
          onOpenQuizPreview={state.openQuizPreview}
          onArchiveStatusChange={(item, nextStatus, archiveReason) =>
            void state.handleChangeStatus(item, nextStatus, archiveReason)
          }
          onArchiveTrackStatus={(trackId, nextStatus, archiveReason) =>
            void state.handleChangeTrackStatus(trackId, nextStatus, archiveReason)
          }
          onToggleFeatured={(item) => void state.handleToggleFeatured(item)}
          onRequestDelete={state.setDeletingItem}
        />
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(state.deletingItem)}
        onClose={() => state.setDeletingItem(null)}
        onConfirm={() => void state.handleConfirmDelete()}
        title={state.deletingItem?.title ?? ''}
        itemTypeLabel={deletingConfig?.itemTypeLabel ?? 'nội dung'}
      />

      {state.previewTarget && (
        <CmsContentPreviewModal
          isOpen
          kind={state.previewTarget.kind}
          contentId={state.previewTarget.contentId}
          onClose={state.closeCmsPreview}
          onChanged={() => void state.refreshAll()}
        />
      )}
    </div>
  );
}
