import type { ReactNode } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type BottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
};

/** A panel that slides up from the bottom. Tap outside or press Esc to close. */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  return (
    <ModalOverlay
      isDismissable
      isOpen={isOpen}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      className="fx-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        display: 'flex',
        alignItems: 'flex-end',
        backgroundColor: theme.overlayBackground,
      }}
    >
      <Modal className="fx-sheet-up" style={{ width: '100%' }}>
        <Dialog
          aria-label={title}
          className="fx-stagger"
          style={{
            ...styles.lightScrollbar,
            outline: 'none',
            boxSizing: 'border-box',
            maxHeight: '88dvh',
            overflowY: 'auto',
            borderRadius: '28px 28px 0 0',
            padding: '12px 22px calc(22px + env(safe-area-inset-bottom))',
            color: theme.pageText,
            backgroundColor: theme.mobilePageBackground,
          }}
        >
          <View
            style={{
              width: 42,
              height: 5,
              borderRadius: 5,
              margin: '0 auto 12px',
              backgroundColor: theme.tableBorder,
            }}
          />
          <Text style={{ display: 'block', fontSize: 20, fontWeight: 800 }}>
            {title}
          </Text>
          {subtitle && (
            <Text
              style={{
                display: 'block',
                marginTop: 4,
                fontSize: 14,
                lineHeight: 1.45,
                color: theme.pageTextLight,
              }}
            >
              {subtitle}
            </Text>
          )}
          {children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
