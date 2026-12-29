import { describe, expect, it } from 'vitest';
import {
  createResponseDraft,
  createSurvey,
  emptySurveyForm,
  getLeafCriteria,
  getResponseAnswers,
  getSurveyCriteriaSetOptions,
  getSurveyResponses,
  moveSurveyTo,
  performanceSurveysStore,
  refreshSurveyTotals,
  respondentKeys,
  saveResponseDraft,
  surveyMeanScore,
  surveyResponsesStore,
  validateResponseDraft
} from './performanceSurveyData';

const byCode = (code: string) => performanceSurveysStore.value.find(survey => survey.code === code)!;

describe('performance survey data', () => {
  it('matches the hr_pms-v9 survey examples', () => {
    const rows = ['PSV-2018EC-0001', 'PSV-2018EC-0002', 'PSV-FY27-0001', 'PSV-FY27-0002', 'PSV-2026-0001']
      .map(byCode)
      .map(survey => [survey.survey_state_lookup_value_id, survey.response_count, survey.result_score]);
    expect(rows).toEqual([
      ['analysed', 9, 78.4],
      ['open', 412, null],
      ['closed', 1830, 86.1],
      ['draft', null, null],
      ['draft', null, null]
    ]);
  });

  it('keeps stored totals equal to the seeded responses', () => {
    for (const code of ['PSV-2018EC-0001', 'PSV-2018EC-0002', 'PSV-FY27-0001']) {
      const survey = byCode(code);
      expect(getSurveyResponses(survey.id)).toHaveLength(survey.response_count!);
      if (survey.result_score !== null) expect(surveyMeanScore(survey.id)).toBe(survey.result_score);
    }
  });

  it('matches the response and answer examples', () => {
    const score = (id: number) => surveyResponsesStore.value.find(response => response.id === id)!.score;
    expect([1, 2, 3, 4, 5].map(score)).toEqual([81, 74, 80, 90, 70]);
    expect(getResponseAnswers(1).slice(0, 5).map(answer => answer.weighted_score)).toEqual([8, 12, 15, 6, 12]);
  });

  it('sets only the key that matches the respondent type', () => {
    const set = (type: Parameters<typeof respondentKeys>[0]) =>
      Object.entries(respondentKeys(type, 7)).filter(([, value]) => value !== null).map(([key]) => key);
    expect(set('stakeholder')).toEqual(['stakeholder_group_member_id']);
    expect(set('customer')).toEqual(['party_id']);
    expect(set('employee')).toEqual(['employee_id']);
    expect(set('committee')).toEqual(['committee_id']);
    expect(set('anonymous')).toEqual([]);
  });

  it('offers only survey criteria sets', () => {
    expect(getSurveyCriteriaSetOptions(20).map(option => option.value)).toEqual(['3', '4', '8']);
  });

  it('runs draft, open, closed, analysed in order and freezes the totals', () => {
    const survey = createSurvey({
      ...emptySurveyForm(),
      entity_id: '20',
      name: 'Pulse',
      performance_period_id: '1',
      evaluation_criteria_set_id: '8'
    });
    expect(survey.code).toBe('PSV-2018EC-0003');
    expect(moveSurveyTo(survey, 'closed').ok).toBe(false);
    expect(moveSurveyTo(survey, 'open').ok).toBe(true);

    const draft = createResponseDraft(8, null);
    const noWindow = { opens_at: null, closes_at: null };
    expect(validateResponseDraft(draft, 8, noWindow).answers).toBeTruthy();
    for (const criterion of getLeafCriteria(8)) draft.answers[criterion.id].pointId = '2';
    expect(validateResponseDraft(draft, 8, noWindow)).toEqual({});
    const responseId = saveResponseDraft(survey, draft);
    saveResponseDraft(survey, { ...draft, id: responseId });
    refreshSurveyTotals(survey);
    expect(survey.response_count).toBe(1);
    const criteria = getResponseAnswers(responseId).map(answer => answer.evaluation_criterion_id);
    expect(new Set(criteria).size).toBe(criteria.length);

    moveSurveyTo(survey, 'closed');
    expect(moveSurveyTo(survey, 'analysed').ok).toBe(true);
    saveResponseDraft(survey, draft);
    refreshSurveyTotals(survey);
    expect([survey.response_count, survey.result_score]).toEqual([1, 80]);
  });
});
