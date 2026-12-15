import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Apple,
  AudioWaveform,
  Biohazard,
  Brain,
  Database,
  ExternalLink,
  Flower2,
  Gem,
  HeartHandshake,
  Home,
  Layers3,
  Leaf,
  LibraryBig,
  Microscope,
  Mountain,
  Palette,
  Radiation,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import LicenseGuardPanel from '@/components/LicenseGuardPanel';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { ANATOMY_DATABASES, getEntriesForDatabase } from '@/utils/anatomyDatabases';
import { FREQUENCY_DATABASES, getEntriesForFrequencyDatabase } from '@/utils/frequencyDatabases';
import { getMeridianStats, getTotalPointCount } from '@/utils/meridianPointsDatabase';
import {
  getBuiltInLegalAssessment,
  getResearchSource,
  RATE_SYSTEM_LEGAL_ASSESSMENTS,
  RESEARCH_REVIEW_DATE,
  RESEARCH_SOURCES,
  RESEARCH_STATUS_LABELS,
  RESONANCE_TOPIC_GROUPS,
  type ResearchSourceStatus,
} from '@/utils/resonanceResearchCatalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface SavedWordDatabase {
  id: string;
  name: string;
  entry_count: number;
  created_at: string;
}

interface InventoryDatabase {
  id: string;
  name: string;
  category: string;
  entryCount: number;
}

const GROUP_ICONS: Record<string, LucideIcon> = {
  anatomie: Activity,
  tcm: Brain,
  kraeuter: Leaf,
  homoeopathie: Sparkles,
  essenzen: Flower2,
  mineralien: Gem,
  farben: Palette,
  ernaehrung: Apple,
  mikrobiologie: Microscope,
  schwermetalle: Biohazard,
  'toxische-stoerfelder': Radiation,
  geopathie: Mountain,
  psyche: HeartHandshake,
  frequenzen: AudioWaveform,
};

const STATUS_VARIANTS: Record<ResearchSourceStatus, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  open: 'default',
  attribution: 'secondary',
  sharealike: 'outline',
  restricted: 'destructive',
};

const BUILT_IN_DATABASES: InventoryDatabase[] = [
  ...Object.entries(ANATOMY_DATABASES).map(([key, database]) => ({
    id: `anatomie-${key}`,
    name: database.name,
    category: `Anatomie · ${database.category}`,
    entryCount: getEntriesForDatabase(key).length,
  })),
  ...Object.entries(FREQUENCY_DATABASES).map(([key, database]) => ({
    id: `frequenz-${key}`,
    name: database.name,
    category: `Frequenzen · ${database.category}`,
    entryCount: getEntriesForFrequencyDatabase(key).length,
  })),
  {
    id: 'meridianpunkte',
    name: 'Meridian- & Akupunkturpunkte',
    category: `TCM · ${getMeridianStats().totalMeridians} Meridiane einschließlich Extrapunkten`,
    entryCount: getTotalPointCount(),
  },
];

const formatNumber = (value: number) => new Intl.NumberFormat('de-DE').format(value);
const normalize = (value: string) => value.toLocaleLowerCase('de-DE');

const ResonanceDatabasesPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'themen';
  const query = searchParams.get('q') ?? '';
  const rights = searchParams.get('rights') ?? 'all';

  const { data: savedDatabases = [], isLoading, isError } = useQuery({
    queryKey: ['resonance-word-databases', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_word_database_inventory');

      if (error) throw error;
      return (data ?? []) as SavedWordDatabase[];
    },
  });

  const savedEntryCount = useMemo(
    () => savedDatabases.reduce((sum, database) => sum + database.entry_count, 0),
    [savedDatabases],
  );
  const builtInEntryCount = useMemo(
    () => BUILT_IN_DATABASES.reduce((sum, database) => sum + database.entryCount, 0),
    [],
  );

  const filteredGroups = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) return RESONANCE_TOPIC_GROUPS;
    return RESONANCE_TOPIC_GROUPS.filter((group) =>
      normalize([group.title, group.description, group.semanticRule, ...group.subareas].join(' ')).includes(needle),
    );
  }, [query]);

  const filteredSources = useMemo(() => {
    const needle = normalize(query.trim());
    return RESEARCH_SOURCES.filter((source) => {
      const matchesRights = rights === 'all' || source.status === rights;
      const matchesQuery = !needle || normalize([
        source.id,
        source.name,
        source.provider,
        source.license,
        source.description,
        source.usage,
        source.format,
        source.note ?? '',
      ].join(' ')).includes(needle);
      return matchesRights && matchesQuery;
    });
  }, [query, rights]);

  const filteredBuiltIns = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) return BUILT_IN_DATABASES;
    return BUILT_IN_DATABASES.filter((database) =>
      normalize(`${database.name} ${database.category}`).includes(needle),
    );
  }, [query]);

  const filteredSavedDatabases = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) return savedDatabases;
    return savedDatabases.filter((database) => normalize(database.name).includes(needle));
  }, [query, savedDatabases]);

  const updateParams = (updates: Record<string, string | null>) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(updates).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      return next;
    });
  };

  const resultCount = activeTab === 'quellen'
    ? filteredSources.length
    : activeTab === 'bestand'
      ? filteredBuiltIns.length + filteredSavedDatabases.length
      : filteredGroups.length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Link to="/" aria-label="Zurück zur Startseite">
              <Button variant="outline" size="icon"><Home className="h-4 w-4" /></Button>
            </Link>
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                <LibraryBig className="h-4 w-4" />
                Recherche, Fachbegriffe und Bestand
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Resonanz-Datenbanken</h1>
              <p className="mt-2 max-w-3xl text-muted-foreground">
                Kuratierte Themengruppen und rechtlich eingeordnete Online-Quellen für eigene wortenergetische Resonanzlisten – zusammen mit allem, was bereits in Ihrem Konto vorhanden ist.
              </p>
            </div>
          </div>
          <Link to="/copen-visualisierung-v2">
            <Button variant="outline" className="shrink-0">
              <Database className="mr-2 h-4 w-4" />
              Zur Wortenergie-Analyse
            </Button>
          </Link>
        </div>

        <Card className="mb-6 border-primary/20 bg-primary/5">
          <CardContent className="flex flex-col gap-3 p-5 text-sm sm:flex-row sm:items-start">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="font-medium">Fachbegriffe und radionische Deutungen bleiben getrennt.</p>
              <p className="text-muted-foreground">
                Die Quellen liefern Terminologie und Fachkontext, keine Wirksamkeitsnachweise für Radionik. Traditionelle Zuordnungen werden als solche gekennzeichnet. Recherche- und Lizenzstand: {RESEARCH_REVIEW_DATE}; vor einem späteren Import wird die konkrete Datenversion erneut geprüft.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card><CardContent className="p-5"><div className="text-2xl font-bold">{RESONANCE_TOPIC_GROUPS.length}</div><p className="text-sm text-muted-foreground">vorgeschlagene Themengruppen</p></CardContent></Card>
          <Card><CardContent className="p-5"><div className="text-2xl font-bold">{RESEARCH_SOURCES.length}</div><p className="text-sm text-muted-foreground">dokumentierte Online-Quellen</p></CardContent></Card>
          <Card><CardContent className="p-5"><div className="text-2xl font-bold">{BUILT_IN_DATABASES.length}</div><p className="text-sm text-muted-foreground">integrierte Systeme · {formatNumber(builtInEntryCount)} Einträge</p></CardContent></Card>
          <Card><CardContent className="p-5"><div className="text-2xl font-bold">{isLoading ? '…' : savedDatabases.length}</div><p className="text-sm text-muted-foreground">eigene Wortlisten · {formatNumber(savedEntryCount)} Einträge</p></CardContent></Card>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) => updateParams({ tab: value, q: null, rights: null })}
          className="space-y-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4 lg:w-auto">
              <TabsTrigger value="themen" className="gap-2"><Layers3 className="h-4 w-4" />Themengruppen</TabsTrigger>
              <TabsTrigger value="quellen" className="gap-2"><ShieldCheck className="h-4 w-4" />Quellen</TabsTrigger>
              <TabsTrigger value="bestand" className="gap-2"><Database className="h-4 w-4" />Ihr Bestand</TabsTrigger>
              <TabsTrigger value="guard" className="gap-2"><ShieldCheck className="h-4 w-4" />Lizenz-Guard</TabsTrigger>
            </TabsList>
            <div className="relative w-full lg:max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => updateParams({ q: event.target.value || null })}
                placeholder={activeTab === 'themen' ? 'Themen durchsuchen …' : activeTab === 'quellen' ? 'Quelle oder Lizenz suchen …' : 'Alle Datenbanken durchsuchen …'}
                className="pl-9"
                aria-label="Aktuellen Bereich durchsuchen"
              />
            </div>
          </div>

          <div className="text-sm text-muted-foreground" aria-live="polite">
            {resultCount} {resultCount === 1 ? 'Treffer' : 'Treffer'}
          </div>

          <TabsContent value="themen" className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              {filteredGroups.map((group) => {
                const Icon = GROUP_ICONS[group.id] ?? Layers3;
                const sources = group.sourceIds.map(getResearchSource).filter(Boolean);
                return (
                  <Card key={group.id} className="flex flex-col transition-colors hover:border-primary/30">
                    <CardHeader>
                      <div className="flex items-start gap-3">
                        <div className="rounded-lg bg-primary/10 p-2.5 text-primary"><Icon className="h-5 w-5" /></div>
                        <div>
                          <CardTitle className="text-xl">{group.title}</CardTitle>
                          {(group.referenceOnly || group.suggested) && (
                            <Badge variant={group.referenceOnly ? 'destructive' : 'outline'} className="mt-1">{group.referenceOnly ? 'Nur Referenz – keine Inhalte übernommen' : 'Vorschlag'}</Badge>
                          )}
                          <CardDescription className="mt-2 leading-relaxed">{group.description}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-4">
                      <div className="flex flex-wrap gap-2">
                        {group.subareas.map((area) => <Badge key={area} variant="secondary">{area}</Badge>)}
                      </div>
                      <div className="rounded-md bg-muted/60 p-3 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Semantische Regel: </span>{group.semanticRule}
                      </div>
                      <div className="mt-auto">
                        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Passende Quellen</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-2">
                          {sources.map((source) => source && (
                            <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                              {source.name}<ExternalLink className="h-3 w-3" />
                            </a>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Empfohlener Datenstandard für jeden Begriff</CardTitle>
                <CardDescription>Damit spätere Imports deduplizierbar, nachprüfbar und rechtlich nachvollziehbar bleiben.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {['Vorzugsbegriff', 'Synonyme', 'Sprache', 'Wissenschaftlicher Name', 'Begriffstyp', 'Quell-ID', 'Quellenversion', 'Lizenz', 'Attribution', 'Aussagenstatus'].map((field) => (
                  <Badge key={field} variant="outline">{field}</Badge>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="guard">
            <LicenseGuardPanel />
          </TabsContent>

          <TabsContent value="quellen" className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-sm text-muted-foreground">Nutzungsrecht:</span>
              {[
                ['all', 'Alle'],
                ['open', 'Frei / CC0'],
                ['attribution', 'Namensnennung'],
                ['sharealike', 'ShareAlike'],
                ['restricted', 'Nicht geklärt'],
              ].map(([value, label]) => (
                <Button key={value} type="button" size="sm" variant={rights === value ? 'default' : 'outline'} onClick={() => updateParams({ rights: value === 'all' ? null : value })}>
                  {label}
                </Button>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {filteredSources.map((source) => (
                <Card key={source.id} className="flex flex-col">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-lg">{source.name}</CardTitle>
                        <CardDescription className="mt-1">{source.provider}</CardDescription>
                      </div>
                      <Badge variant={STATUS_VARIANTS[source.status]}>{RESEARCH_STATUS_LABELS[source.status]}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-4">
                    <p className="text-sm leading-relaxed">{source.description}</p>
                    <Separator />
                    <dl className="space-y-3 text-sm">
                      <div><dt className="font-medium">Lizenz / Nutzungsbedingungen</dt><dd className="mt-1 text-muted-foreground">{source.license}</dd></div>
                      <div><dt className="font-medium">Datenzugang</dt><dd className="mt-1 text-muted-foreground">{source.format}</dd></div>
                      <div><dt className="font-medium">Empfohlene Verwendung</dt><dd className="mt-1 text-muted-foreground">{source.usage}</dd></div>
                      {source.note && <div><dt className="font-medium">Wichtige Grenze</dt><dd className="mt-1 text-muted-foreground">{source.note}</dd></div>}
                    </dl>
                    <a href={source.url} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-medium text-primary hover:underline">
                      Originalquelle öffnen<ExternalLink className="h-4 w-4" />
                    </a>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="bg-muted/40">
              <CardContent className="p-5 text-sm text-muted-foreground">
                <strong className="text-foreground">Noch nicht importiert:</strong> Dieser Katalog ist die fachliche und rechtliche Vorauswahl. „Nicht geklärt“ bedeutet: bisher nicht erlaubt oder rechtlich offen. Solche Quellen bleiben gesperrt, bis die Rechtslage ermittelt ist oder eine schriftliche Lizenz vorliegt. Proprietäre Raten, Herstellerlisten und moderne Heilstein- oder Essenztexte werden nicht kopiert.
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bestand" className="space-y-8">
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="p-5 text-sm text-muted-foreground">
                <strong className="text-foreground">Bestandsaufnahme, keine nachträgliche Lizenzbestätigung:</strong> Für die bereits integrierten und gespeicherten Listen sind nicht durchgängig Herkunfts- und Lizenzmetadaten hinterlegt. Vor einer Weitergabe oder Veröffentlichung einzelner Bestände sollten deren Quellen deshalb gesondert dokumentiert werden.
              </CardContent>
            </Card>

            <section className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Integrierte Systeme</h2>
                <p className="text-muted-foreground">{filteredBuiltIns.length} von {BUILT_IN_DATABASES.length} Systemen · insgesamt {formatNumber(builtInEntryCount)} Einträge</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBuiltIns.map((database) => (
                  <Card key={database.id}>
                    <CardContent className="p-4">
                      <p className="font-medium">{database.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{database.category}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge variant="outline">{formatNumber(database.entryCount)} Einträge</Badge>
                        {getBuiltInLegalAssessment(database.id) && <Badge variant="destructive">Rechtlich nicht geklärt – nicht weitergeben</Badge>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <Separator />

            <section className="space-y-4" aria-labelledby="rechtslage-ratensysteme">
              <div>
                <h2 id="rechtslage-ratensysteme" className="text-2xl font-semibold">Rechtslage: Paul Schmidt, Rife und Copen</h2>
                <p className="text-muted-foreground">Recherchestand {RESEARCH_REVIEW_DATE}. Dies ist eine sorgfältige Einordnung, keine Rechtsberatung; vor einer Weitergabe an Dritte bitte anwaltlich bestätigen lassen.</p>
              </div>
              <div className="grid gap-4 lg:grid-cols-3">
                {RATE_SYSTEM_LEGAL_ASSESSMENTS.map((assessment) => (
                  <Card key={assessment.id} data-testid={`rechtslage-${assessment.id}`} className="flex flex-col border-destructive/30">
                    <CardHeader>
                      <CardTitle className="text-lg">{assessment.title}</CardTitle>
                      <CardDescription>Rechteinhaber: {assessment.rightsHolder}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-4 text-sm">
                      <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
                        {assessment.findings.map((finding) => <li key={finding}>{finding}</li>)}
                      </ul>
                      <div className="rounded-md bg-destructive/10 p-3">
                        <span className="font-medium">Folge für diese App: </span>{assessment.consequence}
                      </div>
                      <div className="mt-auto flex flex-col gap-1">
                        {assessment.references.map((reference) => (
                          <a key={reference.url} href={reference.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                            {reference.label}<ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <Separator />

            <section className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Ihre gespeicherten Wortlisten</h2>
                <p className="text-muted-foreground">{filteredSavedDatabases.length} von {savedDatabases.length} Listen · {formatNumber(savedEntryCount)} Einträge im Gesamtbestand</p>
              </div>

              {isLoading && <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-20" />)}</div>}
              {isError && <Card><CardContent className="p-5 text-sm text-destructive">Die gespeicherten Wortlisten konnten nicht geladen werden. Bitte öffnen Sie den Bereich erneut.</CardContent></Card>}
              {!isLoading && !isError && savedDatabases.length === 0 && <Card><CardContent className="p-5 text-sm text-muted-foreground">In Ihrem Konto sind noch keine eigenen Wortlisten gespeichert.</CardContent></Card>}

              <div className="grid gap-3 md:grid-cols-2">
                {filteredSavedDatabases.map((database) => (
                  <Card key={database.id}>
                    <CardContent className="flex items-center justify-between gap-4 p-4">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{database.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Erstellt am {new Intl.DateTimeFormat('de-DE').format(new Date(database.created_at))}</p>
                      </div>
                      <Badge variant="secondary" className="shrink-0">{formatNumber(database.entry_count)} Einträge</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          </TabsContent>
        </Tabs>

        {resultCount === 0 && (
          <Card className="mt-6"><CardContent className="p-8 text-center text-muted-foreground">Keine passenden Einträge gefunden. Bitte ändern Sie den Suchbegriff oder den Nutzungsrecht-Filter.</CardContent></Card>
        )}
      </div>
    </div>
  );
};

export default ResonanceDatabasesPage;
