import {
  createEmpowerClient,
  createMockEmpowerClient,
  demoControls,
  EmpowerError,
} from '@/api/empower';
import { createHttpEmpowerClient } from '@/api/empower/http-client';
import type { NewQuestionnaire } from '@/domain/questionnaire';
import type { NewVisit } from '@/domain/visit';

const visit: NewVisit = {
  category: 'pharmacy',
  visitType: 'Pharmacy',
  date: '2026-11-03',
  costCoverage: 'Out of pocket',
  expenses: [],
};

describe('mock EmPOWER client', () => {
  it('saves appointments and outcomes, and never changes an appointment', async () => {
    const client = createMockEmpowerClient();
    const saved = await client.createAppointment({
      category: 'rehab',
      visitType: 'Physiotherapist',
      place: 'Riverside Physiotherapy',
      date: '2026-12-18',
    });
    await client.recordAppointmentOutcome({ appointmentRef: saved.id, outcome: 'didNotHappen' });
    expect((await client.listAppointments()).appointments).toEqual([saved]);
    expect(await client.listAppointmentOutcomes()).toMatchObject([
      { appointmentRef: saved.id, outcome: 'didNotHappen' },
    ]);
  });

  it('is used when no API URL is configured', async () => {
    const client = createEmpowerClient(undefined);
    expect(await client.getSession()).not.toBeNull();
  });

  it('saves and lists visits, newest first', async () => {
    const client = createMockEmpowerClient();
    await client.createVisit({ ...visit, date: '2026-10-01' });
    const saved = await client.createVisit(visit);
    expect(saved.id).toBeTruthy();
    expect((await client.listVisits()).visits.map((v) => v.date)).toEqual([
      '2026-11-03',
      '2026-10-01',
    ]);
    await client.deleteVisit(saved.id);
    expect((await client.listVisits()).visits).toHaveLength(1);
  });

  it('saves, lists and deletes medications', async () => {
    const client = createMockEmpowerClient();
    const saved = await client.createMedication({
      name: 'Aspirin',
      dose: 325,
      doseUnit: 'mg',
      pillsPerDose: 1,
      dosesPerDay: 1,
      takenDaily: true,
      costTypes: ['OHIP'],
      source: 'typed',
    });
    expect((await client.listMedications()).medications).toEqual([saved]);
    await client.deleteMedication(saved.id);
    expect((await client.listMedications()).medications).toEqual([]);
  });

  it('saves and lists questionnaires', async () => {
    const client = createMockEmpowerClient();
    const saved = await client.submitQuestionnaire({
      kind: 'intake',
      answers: { employed: false, retired: true, income: 'Prefer not to answer' },
    });
    expect(saved).toMatchObject({ kind: 'intake', id: expect.any(String) });
    expect(Date.parse(saved.submittedAt)).not.toBeNaN();
    expect(await client.listQuestionnaires()).toEqual([saved]);
  });

  it('rejects data calls when signed out', async () => {
    const client = createMockEmpowerClient({ signedIn: false });
    await expect(client.listVisits()).rejects.toBeInstanceOf(EmpowerError);
    await client.signIn({ username: 'demo', password: 'demo' });
    await expect(client.listVisits()).resolves.toEqual({ visits: [], unreadable: 0 });
  });

  it('skips ahead for reviewers by moving saved questionnaires back in time', async () => {
    const client = createMockEmpowerClient();
    // Fictional; only the date matters here.
    const saved = await client.submitQuestionnaire({ kind: 'intake' } as NewQuestionnaire);
    await demoControls(client)!.skipAhead(90);
    const [moved] = await client.listQuestionnaires();
    expect(Date.parse(saved.submittedAt) - Date.parse(moved.submittedAt)).toBe(
      90 * 24 * 60 * 60 * 1000,
    );
  });

  it('offers no demo controls on the real EmPOWER client', () => {
    expect(demoControls(createHttpEmpowerClient('https://example.org'))).toBeUndefined();
  });
});
