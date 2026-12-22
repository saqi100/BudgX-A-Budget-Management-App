import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { Toggle } from '@actual-app/components/toggle';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import {
  emailReportNow,
  isReportEmailReady,
  loadReportEmail,
  saveReportEmail,
  signedInEmail,
} from '#cloud';
import type { ReportEmail } from '#cloud';
import { useLocale } from '#hooks/useLocale';

type Loaded = Awaited<ReturnType<typeof loadReportEmail>> & {
  email: string | null;
  isReady: boolean;
};

const SELECT_STYLE = {
  flex: 1,
  minWidth: 0,
  height: 48,
  padding: '0 12px',
  borderRadius: 14,
  border: `1px solid ${theme.tableBorder}`,
  color: theme.formInputText,
  backgroundColor: theme.formInputBackground,
  fontSize: 16,
};

function Note({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{
        display: 'block',
        fontSize: 13.5,
        lineHeight: 1.45,
        color: theme.pageTextLight,
      }}
    >
      {children}
    </Text>
  );
}

/** Emails the report once, or on a schedule, to the signed-in address. */
export function ReportEmailForm({ month }: { month: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [loaded, setLoaded] = useState<Loaded | 'failed' | null>(null);
  const [settings, setSettings] = useState<ReportEmail | null>(null);
  const [busy, setBusy] = useState<'now' | 'save' | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    async function load() {
      const email = await signedInEmail();
      const isReady = email != null && (await isReportEmailReady());
      const saved = isReady ? await loadReportEmail() : null;
      if (!isCurrent) return;
      setLoaded({
        email,
        isReady,
        lastSentOn: null,
        lastError: null,
        ...saved,
      } as Loaded);
      setSettings(saved?.settings ?? null);
    }
    load().catch(() => {
      if (isCurrent) setLoaded('failed');
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  if (loaded == null) {
    return (
      <Note>
        <Trans>Checking email settings…</Trans>
      </Note>
    );
  }
  if (loaded === 'failed') {
    return (
      <Note>
        <Trans>
          Email settings could not be loaded. Check your connection and open
          this again.
        </Trans>
      </Note>
    );
  }
  if (!loaded.email) {
    return (
      <Note>
        <Trans>Log in to get this report by email, now or every month.</Trans>
      </Note>
    );
  }
  if (!loaded.isReady || !settings) {
    return (
      <Note>
        <Trans>
          Email is not switched on for BudgX yet. You can open and share the
          report meanwhile.
        </Trans>
      </Note>
    );
  }

  const email = loaded.email;
  const isWeekly = settings.frequency === 'weekly';
  const change = (next: Partial<ReportEmail>) => {
    setMessage(null);
    setSettings({ ...settings, ...next });
  };

  const onEmailNow = async () => {
    setBusy('now');
    setMessage(null);
    const result = await emailReportNow(month).catch(() => 'failed' as const);
    setBusy(null);
    setMessage(
      result === 'sent'
        ? { text: t('Sent to {{email}}.', { email }) }
        : result === 'too_soon'
          ? {
              text: t('Just sent. Wait two minutes to send it again.'),
              isError: true,
            }
          : {
              text: t('The email could not be sent. Try again later.'),
              isError: true,
            },
    );
  };

  const onSave = async () => {
    setBusy('save');
    setMessage(null);
    try {
      await saveReportEmail(settings);
      setMessage({
        text: settings.enabled
          ? t('Saved. The report will be emailed to {{email}}.', { email })
          : t('Saved. No scheduled emails will be sent.'),
      });
    } catch {
      setMessage({
        text: t('The schedule could not be saved. Try again.'),
        isError: true,
      });
    }
    setBusy(null);
  };

  // 5 January 2026 is a Monday.
  const days = isWeekly
    ? Array.from({ length: 7 }, (_, i) =>
        monthUtils.format(monthUtils.addDays('2026-01-05', i), 'EEEE', locale),
      )
    : Array.from({ length: 28 }, (_, i) =>
        t('Day {{day}} of the month', { day: i + 1 }),
      );

  return (
    <View style={{ gap: 12 }}>
      <ButtonWithLoading
        isLoading={busy === 'now'}
        isDisabled={busy != null}
        style={{ minHeight: 48 }}
        onPress={onEmailNow}
      >
        <Trans>Email it to me now</Trans>
      </ButtonWithLoading>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: 44,
        }}
      >
        <label
          htmlFor="report-email-enabled"
          style={{ fontSize: 15, fontWeight: 600 }}
        >
          <Trans>Email it on a schedule</Trans>
        </label>
        <Toggle
          id="report-email-enabled"
          isOn={settings.enabled}
          onToggle={enabled => change({ enabled })}
        />
      </View>
      {settings.enabled && (
        <>
          <View
            className="fx-segmented"
            role="group"
            aria-label={t('How often')}
          >
            {(['weekly', 'monthly'] as const).map(frequency => (
              <Button
                key={frequency}
                variant="bare"
                aria-pressed={settings.frequency === frequency}
                style={{ minHeight: 40 }}
                onPress={() => change({ frequency, send_day: 1 })}
              >
                {frequency === 'weekly' ? t('Every week') : t('Every month')}
              </Button>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <select
              aria-label={t('Day')}
              value={settings.send_day}
              onChange={e => change({ send_day: Number(e.target.value) })}
              style={SELECT_STYLE}
            >
              {days.map((label, i) => (
                <option key={label} value={i + 1}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label={t('Time')}
              value={settings.send_hour}
              onChange={e => change({ send_hour: Number(e.target.value) })}
              style={{ ...SELECT_STYLE, flex: '0 0 112px' }}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {`${String(hour).padStart(2, '0')}:00`}
                </option>
              ))}
            </select>
          </View>
          <Note>
            {isWeekly ? (
              <Trans>
                Each week you get the month so far, up to the last time BudgX
                saved your budget.
              </Trans>
            ) : (
              <Trans>
                Each month you get the full month before, up to the last time
                BudgX saved your budget.
              </Trans>
            )}
          </Note>
        </>
      )}
      <ButtonWithLoading
        variant="primary"
        isLoading={busy === 'save'}
        isDisabled={busy != null}
        style={{ minHeight: 48 }}
        onPress={onSave}
      >
        <Trans>Save schedule</Trans>
      </ButtonWithLoading>
      {message ? (
        <Text
          role="status"
          style={{
            fontSize: 14,
            lineHeight: 1.45,
            color: message.isError ? theme.errorText : theme.noticeText,
          }}
        >
          {message.text}
        </Text>
      ) : loaded.lastError ? (
        <Note>
          {loaded.lastError === 'no_report'
            ? t(
                'The last email was skipped: BudgX had no report saved for that month.',
              )
            : t('The last email could not be sent. BudgX will try again.')}
        </Note>
      ) : (
        loaded.lastSentOn && (
          <Note>
            {t('Last sent on {{date}}.', {
              date: monthUtils.format(loaded.lastSentOn, 'd MMMM yyyy', locale),
            })}
          </Note>
        )
      )}
    </View>
  );
}
