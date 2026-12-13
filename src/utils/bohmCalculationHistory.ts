import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { BohmIntegration, KlientenFeldErgebnis } from './clientFieldAlgorithms';

export interface BohmCalculationRecord {
  id: string;
  patientId: string | null;
  clientName: string;
  createdAt: string;
  bohmIntegration: BohmIntegration;
}

interface SaveBohmCalculationInput {
  result: KlientenFeldErgebnis;
  patientId: string | null;
  clientName: string;
}

const toJson = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;

function mapCalculation(row: {
  id: string;
  patient_id: string | null;
  client_name: string;
  created_at: string;
  bohm_integration: Json | null;
}): BohmCalculationRecord | null {
  if (!row.bohm_integration) return null;

  return {
    id: row.id,
    patientId: row.patient_id,
    clientName: row.client_name,
    createdAt: row.created_at,
    bohmIntegration: row.bohm_integration as unknown as BohmIntegration
  };
}

export async function saveBohmCalculation({
  result,
  patientId,
  clientName
}: SaveBohmCalculationInput): Promise<BohmCalculationRecord> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Bitte melden Sie sich an, um die Berechnung zu speichern.');

  const { data, error } = await supabase
    .from('morphic_field_calculations')
    .insert({
      user_id: user.id,
      patient_id: patientId,
      client_name: clientName,
      field_intensity: result.fieldStrength,
      coherence: result.coherence,
      resonance_frequency: result.resonanceFrequency,
      geometric_form: result.empfehlungen.geometrie,
      intention_type: result.empfehlungen.intention,
      numerical_sequence: toJson(result.persönlicheSignatur.copenSequenz),
      quantum_states: null,
      tcm_analysis: toJson(result.tcmAnalyse),
      bohm_integration: toJson(result.bohmIntegration),
      recommendations: toJson(result.empfehlungen)
    })
    .select('id, patient_id, client_name, created_at, bohm_integration')
    .single();

  if (error) throw error;
  const saved = mapCalculation(data);
  if (!saved) throw new Error('Die Bohm-Werte konnten nicht gespeichert werden.');
  return saved;
}

export async function loadLatestBohmCalculation(
  patientId: string
): Promise<BohmCalculationRecord | null> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) return null;

  const { data, error } = await supabase
    .from('morphic_field_calculations')
    .select('id, patient_id, client_name, created_at, bohm_integration')
    .eq('user_id', user.id)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? mapCalculation(data) : null;
}
