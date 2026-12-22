import type { ReactNode } from 'react';

import { Button } from '@actual-app/components/button';

import { useNavigate } from '#hooks/useNavigate';

import { MoreTileContent } from './MoreTileContent';
import { moreTileStyle } from './moreTileStyle';

type MoreTileProps = {
  icon: ReactNode;
  label: string;
  hint?: string;
  to: string;
};

/** A glass box that opens a page. The help guide opens as its own page. */
export function MoreTile({ icon, label, hint, to }: MoreTileProps) {
  const navigate = useNavigate();
  return (
    <Button
      variant="bare"
      aria-label={label}
      className="fx-press fx-glass"
      onPress={() => {
        if (to.startsWith('/help')) window.open(to, '_blank');
        else void navigate(to);
      }}
      style={moreTileStyle}
    >
      <MoreTileContent icon={icon} label={label} hint={hint} />
    </Button>
  );
}
