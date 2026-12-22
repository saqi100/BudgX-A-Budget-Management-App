import { Button } from '@actual-app/components/button';
import { SvgCheveronRight } from '@actual-app/components/icons/v1';
import { theme } from '@actual-app/components/theme';

import { useNavigate } from '#hooks/useNavigate';

import { MoreLabel } from './MoreLabel';
import { moreRowStyle } from './moreRowStyle';

type MoreRowProps = {
  label: string;
  hint?: string;
  to: string;
};

/** The line that ends a card on the More page and opens another page. */
export function MoreRow({ label, hint, to }: MoreRowProps) {
  const navigate = useNavigate();
  return (
    <Button
      variant="bare"
      aria-label={label}
      onPress={() => navigate(to)}
      // Always the last line of its card.
      style={{ ...moreRowStyle, borderBottom: 0 }}
    >
      <MoreLabel label={label} hint={hint} />
      <SvgCheveronRight
        width={16}
        height={16}
        style={{ color: theme.pageTextLight }}
      />
    </Button>
  );
}
