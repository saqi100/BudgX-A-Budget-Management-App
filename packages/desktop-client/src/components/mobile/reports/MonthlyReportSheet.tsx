import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { cloudEnabled } from '#cloud';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { useLocale } from '#hooks/useLocale';
import { makeMonthlyReport } from '#util/monthlyReport';

import { ReportEmailForm } from './ReportEmailForm';
import { ReportViewer } from './ReportViewer';

/** Hands the page to another app, or saves it where that isn't possible. */
async function sharePage(page: string, month: string, title: string) {
  const name = `budgx-report-${month}.html`;
  const file = new File([page], name, { type: 'text/html' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      // Closing the share panel is not a failure; anything else: save it.
      if (e instanceof Error && e.name === 'AbortError') return;
    }
  }
  await window.Actual.saveFile(page, name, title);
}

type MonthlyReportSheetProps = {
  month: string;
  onClose: () => void;
};

/** Open, share or email the report of one month. */
export function MonthlyReportSheet({
  month,
  onClose,
}: MonthlyReportSheetProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  // Made up front: phones only allow sharing right after a tap.
  const [page, setPage] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [isViewing, setIsViewing] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    makeMonthlyReport(month)
      .then(result => {
        if (isCurrent) setPage(result);
      })
      .catch(e => {
        console.error('Could not make the monthly report', e);
        if (isCurrent) setHasFailed(true);
      });
    return () => {
      isCurrent = false;
    };
  }, [month]);

  const title = t('Report for {{month}}', {
    month: monthUtils.format(month, 'MMMM yyyy', locale),
  });
  const onShare = () => {
    if (page) void sharePage(page, month, title);
  };

  return (
    <>
      <BottomSheet
        isOpen
        onClose={onClose}
        title={title}
        subtitle={t(
          'Income, spending, budget and biggest payments on one page.',
        )}
      >
        {hasFailed && (
          <Text
            role="alert"
            style={{
              display: 'block',
              marginTop: 12,
              fontSize: 14,
              color: theme.errorText,
            }}
          >
            <Trans>The report could not be made. Try again.</Trans>
          </Text>
        )}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Button
            variant="primary"
            isDisabled={!page}
            style={{ flex: 1, minHeight: 48 }}
            onPress={() => setIsViewing(true)}
          >
            <Trans>Open report</Trans>
          </Button>
          <Button
            isDisabled={!page}
            style={{ flex: 1, minHeight: 48 }}
            onPress={onShare}
          >
            <Trans>Share</Trans>
          </Button>
        </View>
        {cloudEnabled && (
          <View
            data-testid="report-email"
            style={{
              gap: 12,
              marginTop: 20,
              paddingTop: 18,
              borderTop: `1px solid ${theme.tableBorder}`,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: 700 }}>
              <Trans>By email</Trans>
            </Text>
            <ReportEmailForm month={month} />
          </View>
        )}
      </BottomSheet>
      {isViewing && page && (
        <ReportViewer
          title={title}
          page={page}
          onShare={onShare}
          onClose={() => setIsViewing(false)}
        />
      )}
    </>
  );
}
