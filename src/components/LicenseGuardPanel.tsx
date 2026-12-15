import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Loader2, ShieldAlert, ShieldCheck, ShieldQuestion, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { RESEARCH_SOURCES, RESEARCH_STATUS_LABELS, type ResearchSource } from '@/utils/resonanceResearchCatalog';
import type { Tables } from '@/integrations/supabase/types';

type Review = Tables<'source_license_reviews'>;

const VERDICT: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive'; icon: typeof ShieldCheck }> = {
  free: { label: 'Frei nutzbar', variant: 'default', icon: ShieldCheck },
  conditions: { label: 'Mit Auflagen', variant: 'secondary', icon: ShieldQuestion },
  blocked: { label: 'Nicht geklärt', variant: 'destructive', icon: ShieldAlert },
};
const MANUAL: Record<string, string> = { pending: 'Freigabe offen (nicht geklärt)', approved: 'Manuell freigegeben', rejected: 'Manuell abgelehnt' };

const asList = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

const buildProtocol = (latest: Map<string, Review>) => {
  const lines = ['# Lizenz-Prüfprotokoll Resonanz-Enzyklopädie', '', `Erstellt: ${new Date().toLocaleString('de-DE')}`, '', '> Automatische KI-Vorprüfung, keine Rechtsberatung. Verbindlich ist nur die manuelle Freigabe.', ''];
  for (const source of RESEARCH_SOURCES) {
    const r = latest.get(source.id);
    lines.push(`## ${source.name}`, `- URL: ${source.url}`, `- Angegebene Lizenz: ${source.license}`);
    if (!r) { lines.push('- Status: noch nicht geprüft', ''); continue; }
    lines.push(`- KI-Einschätzung: ${VERDICT[r.ai_verdict]?.label ?? r.ai_verdict} (${r.model}, ${new Date(r.created_at).toLocaleString('de-DE')})`, `- Manuelle Freigabe: ${MANUAL[r.manual_status]}${r.manual_note ? ` – ${r.manual_note}` : ''}`, `- DSGVO-relevant: ${r.gdpr_relevant ? 'ja' : 'nein'}`, '', r.ai_summary, '', '**Auflagen:**', ...asList(r.requirements).map((x) => `- ${x}`), '', '**Risiken:**', ...asList(r.risks).map((x) => `- ${x}`), '');
  }
  return lines.join('\n');
};

const LicenseGuardPanel = () => {
  const queryClient = useQueryClient();
  const [running, setRunning] = useState<string | null>(null);
  const [batch, setBatch] = useState(false);

  const reviews = useQuery({
    queryKey: ['source-license-reviews'],
    queryFn: async () => {
      const { data, error } = await supabase.from('source_license_reviews').select('*').order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });

  const latest = useMemo(() => {
    const map = new Map<string, Review>();
    for (const r of reviews.data ?? []) if (!map.has(r.source_id)) map.set(r.source_id, r);
    return map;
  }, [reviews.data]);

  const runCheck = async (source: ResearchSource) => {
    setRunning(source.id);
    try {
      const { data, error } = await supabase.functions.invoke('license-guard', {
        body: { sourceId: source.id, name: source.name, provider: source.provider, url: source.url, license: source.license, format: source.format, description: source.description, usage: source.usage, note: source.note },
      });
      if (error || data?.error) throw new Error(typeof data?.error === 'string' ? data.error : 'Prüfung fehlgeschlagen');
      await queryClient.invalidateQueries({ queryKey: ['source-license-reviews'] });
      return true;
    } catch (e) {
      toast.error(`${source.name}: ${e instanceof Error ? e.message : 'Prüfung fehlgeschlagen'}`);
      return false;
    } finally {
      setRunning(null);
    }
  };

  const runAll = async () => {
    setBatch(true);
    for (const source of RESEARCH_SOURCES.filter((s) => !latest.has(s.id))) {
      if (!(await runCheck(source))) break;
    }
    setBatch(false);
  };

  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' | 'pending' }) => {
      const { error } = await supabase.from('source_license_reviews').update({ manual_status: status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['source-license-reviews'] }),
    onError: () => toast.error('Freigabe konnte nicht gespeichert werden'),
  });

  const downloadProtocol = () => {
    const blob = new Blob([buildProtocol(latest)], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Lizenz-Pruefprotokoll_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const counts = { free: 0, conditions: 0, blocked: 0 } as Record<string, number>;
  latest.forEach((r) => { counts[r.ai_verdict] = (counts[r.ai_verdict] ?? 0) + 1; });
  const unchecked = RESEARCH_SOURCES.length - latest.size;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Lizenz-Guard</CardTitle>
          <CardDescription>Jede Quelle wird automatisch auf Urheber-, Datenbank-, Marken- und Datenschutzrechte geprüft. Die KI-Einschätzung ist eine Vorprüfung; verbindlich ist erst Ihre manuelle Freigabe.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge>Frei: {counts.free}</Badge>
          <Badge variant="secondary">Mit Auflagen: {counts.conditions}</Badge>
          <Badge variant="destructive">Nicht geklärt: {counts.blocked}</Badge>
          <Badge variant="outline">Ungeprüft: {unchecked}</Badge>
          <div className="ml-auto flex gap-2">
            <Button onClick={runAll} disabled={batch || !!running || unchecked === 0}>
              {batch && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Alle ungeprüften prüfen
            </Button>
            <Button variant="outline" onClick={downloadProtocol} disabled={latest.size === 0}><Download className="mr-2 h-4 w-4" />Protokoll herunterladen</Button>
          </div>
        </CardContent>
      </Card>

      {reviews.isError && <p className="text-sm text-destructive">Protokoll konnte nicht geladen werden.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {RESEARCH_SOURCES.map((source) => {
          const r = latest.get(source.id);
          const v = r ? VERDICT[r.ai_verdict] : null;
          const Icon = v?.icon ?? ShieldQuestion;
          return (
            <Card key={source.id} data-testid={`guard-${source.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{source.name}</CardTitle>
                    <CardDescription>{source.license} · {RESEARCH_STATUS_LABELS[source.status]}</CardDescription>
                  </div>
                  {v ? <Badge variant={v.variant} className="gap-1 whitespace-nowrap"><Icon className="h-3 w-3" />{v.label}</Badge> : <Badge variant="outline">Ungeprüft</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {r && (
                  <>
                    <p className="text-muted-foreground">{r.ai_summary}</p>
                    {asList(r.requirements).length > 0 && (
                      <div><p className="font-medium">Auflagen</p><ul className="list-disc pl-5 text-muted-foreground">{asList(r.requirements).map((x) => <li key={x}>{x}</li>)}</ul></div>
                    )}
                    {asList(r.risks).length > 0 && (
                      <div><p className="font-medium">Risiken</p><ul className="list-disc pl-5 text-muted-foreground">{asList(r.risks).map((x) => <li key={x}>{x}</li>)}</ul></div>
                    )}
                    <p className="text-xs text-muted-foreground">{MANUAL[r.manual_status]} · geprüft {new Date(r.created_at).toLocaleString('de-DE')}{r.gdpr_relevant ? ' · DSGVO-relevant' : ''}</p>
                  </>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => runCheck(source)} disabled={!!running || batch}>
                    {running === source.id && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}{r ? 'Erneut prüfen' : 'Prüfen'}
                  </Button>
                  {r && r.ai_verdict !== 'blocked' && (
                    <Button size="sm" variant={r.manual_status === 'approved' ? 'default' : 'outline'} onClick={() => decide.mutate({ id: r.id, status: 'approved' })}><CheckCircle2 className="mr-1 h-3 w-3" />Freigeben</Button>
                  )}
                  {r && (
                    <Button size="sm" variant={r.manual_status === 'rejected' ? 'destructive' : 'outline'} onClick={() => decide.mutate({ id: r.id, status: 'rejected' })}><XCircle className="mr-1 h-3 w-3" />Ablehnen</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default LicenseGuardPanel;
