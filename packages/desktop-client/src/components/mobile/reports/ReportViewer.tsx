import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type ReportViewerProps = {
  title: string;
  page: string;
  onShare: () => void;
  onClose: () => void;
};

/** The finished report page, full screen. */
export function ReportViewer({
  title,
  page,
  onShare,
  onClose,
}: ReportViewerProps) {
  const { t } = useTranslation();
  return (
    <ModalOverlay
      isOpen
      onOpenChange={open => {
        if (!open) onClose();
      }}
      style={{ position: 'fixed', inset: 0, zIndex: 3100 }}
    >
      <Modal style={{ height: '100%' }}>
        <Dialog
          aria-label={title}
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            outline: 'none',
            backgroundColor: theme.mobilePageBackground,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              flexShrink: 0,
              padding: 'calc(8px + env(safe-area-inset-top)) 12px 8px',
            }}
          >
            <Button style={{ minHeight: 44 }} onPress={onClose}>
              <Trans>Close</Trans>
            </Button>
            <Button
              variant="primary"
              style={{ minHeight: 44 }}
              onPress={onShare}
            >
              <Trans>Share</Trans>
            </Button>
          </View>
          {/* The page has no scripts, and the sandbox would not run any. */}
          <iframe
            title={title}
            aria-label={t('Report')}
            srcDoc={page}
            sandbox=""
            style={{ flex: 1, width: '100%', border: 0 }}
          />
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
