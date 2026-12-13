import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Atom } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import type { BohmCalculationRecord } from '@/utils/bohmCalculationHistory';

interface BohmCalculationCardProps {
  calculation: BohmCalculationRecord;
  title?: string;
  compact?: boolean;
}

const percent = (value: number) => `${(value * 100).toFixed(1)} %`;

const BohmCalculationCard: React.FC<BohmCalculationCardProps> = ({
  calculation,
  title = 'Gespeicherte Bohm-Berechnung',
  compact = false
}) => {
  const { bohmIntegration: bohm } = calculation;
  const hardware = bohm.hardware;

  return (
    <Card className="border-primary/20 bg-primary/5" data-testid="bohm-calculation-card">
      <CardHeader className={compact ? 'pb-2 pt-3 px-3' : 'pb-3'}>
        <CardTitle className="text-sm flex items-center gap-2">
          <Atom className="w-4 h-4 text-primary" />
          {title}
        </CardTitle>
        <CardDescription className="text-xs">
          Bohm-inspiriertes Modell · {calculation.clientName} · {format(new Date(calculation.createdAt), 'dd.MM.yyyy HH:mm', { locale: de })}
        </CardDescription>
      </CardHeader>
      <CardContent className={`${compact ? 'px-3 pb-3' : ''} space-y-3`}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>
            <span className="text-xs text-muted-foreground">Bohm-Faktor</span>
            <p className="font-semibold">{bohm.gesamtFaktor.toFixed(4)}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Kohärenz</span>
            <p className="font-semibold">{percent(bohm.holomovement.kohärenz)}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Basiskohärenz</span>
            <p className="font-semibold">{percent(bohm.holomovement.basisKohärenz ?? bohm.holomovement.kohärenz)}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Harmonisierungsbedarf</span>
            <p className="font-semibold">{percent(bohm.expliziteOrdnung.harmonisierungsbedarf)}</p>
          </div>
        </div>
        {hardware && (
          <div className="text-xs text-muted-foreground border-t border-primary/10 pt-2">
            <span className="font-medium text-foreground">Hardware-Snapshot:</span>{' '}
            CPU {percent(hardware.cpuQuantumJitter)} · GPU {percent(hardware.gpuRenderingEntropy)} · Zeit {percent(hardware.timeSourceCoherence)} · Netzwerk {percent(hardware.networkLatency)} · RAM {percent(hardware.ramEntropy)} · Kombiniert {percent(hardware.combinedScore)}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Projektspezifisches, von David Bohm inspiriertes Modell; keine originalgetreue physikalische Implementierung.
        </p>
      </CardContent>
    </Card>
  );
};

export default BohmCalculationCard;
