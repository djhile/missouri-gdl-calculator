/*
 * Initial Missouri GDL rule catalog.
 *
 * This is a provenance-aware inventory, not yet wired into buildRoadmap().
 * Keep statutory text, published DOR guidance, and project-owner-confirmed
 * administrative interpretations distinct. Items marked clarification-needed
 * must not be silently promoted into a definitive legal rule.
 */
const RULE_CATALOG_VERSION = '1.0.0-rc.1';
const RULES_LAST_REVIEWED = '2026-12-08';

const SOURCES = {
  rsmo9010: 'https://revisor.mo.gov/main/OneSection.aspx?section=9.010',
  rsmo302178: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.178',
  rsmo302525: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.525',
  rsmo302505: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.505',
  rsmo302574: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.574',
  rsmo302302: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.302',
  dorAlcohol: 'https://dor.mo.gov/driver-license/revocation-reinstatement/dwi.html',
  rsmo302177: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.177',
  dorReinstatement: 'https://dor.mo.gov/driver-license/revocation-reinstatement/reinstatement-requirements.html',
  rsmo302130: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.130',
  rsmo302171: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.171',
  dorGdlDetails: 'https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html',
  dorGdlFaq: 'https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html',
  dorTemporaryLicense: 'https://dor.mo.gov/faq/driver-license/new-look.html',
  dorDriverGuide: 'https://dor.mo.gov/forms/Driver%20Guide.pdf',
  csrChapter1024: 'https://s1.sos.mo.gov/CMSImages/AdRules/csr/current/12csr/12c10-24.pdf'
};

const RULES = [
  {id:'GDL-P08-LICENSING-BIRTHDAY',stage:'age',title:'Licensing anniversary for February 29 births',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'Use February 29 in leap years and March 1 in non-leap years when determining licensing age, thresholds, exemptions and the early graduation window. Preserve the recorded date of birth and independent calendar arithmetic.',sourceIds:['rsmo302130','rsmo302171','rsmo302177','rsmo302178'],note:'P08-01 through P08-05. The linked statutes provide age-threshold context.'},
  {id:'GDL-P07-CONTROLLING-RECORD-DATES',stage:'record',title:'Established alcohol-contact and point-assessed conviction dates',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'Use effective administrative or refusal dates and conviction dates for qualifying criminal actions. Use the latest qualifying action even from the same incident. Use the DOR-recognized effective administrative date when restricted privilege was granted in lieu of ordinary suspension. Separate nonalcoholic traffic for Intermediate from all applicable point-assessed traffic for Full. Exclude only confirmed inapplicable or removed actions. Reinstatement remains separate.',sourceIds:['rsmo302178','rsmo302525','rsmo302505','rsmo302574','rsmo302302','dorAlcohol'],note:'P07-01 through P07-13. Section 302.178 expressly distinguishes nonalcoholic traffic for Intermediate.'},
  {id:'GDL-P06-EARLY-GRADUATION',stage:'full_under_21',title:'Early Full License graduation and required transaction sequence',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'During the 30 calendar days before age 18, an issued valid Intermediate, including a temporary license, can support graduation without a holding minimum. Confirmed issuance and return may precede graduation on the same day. An ordinarily renewable Intermediate expired through the authorized working-day-adjusted renewal deadline can support direct graduation.',sourceIds:['rsmo302178','dorGdlFaq','dorTemporaryLicense'],note:'P06-01 through P06-11. P06-07 is moot in the confirmed direct-graduation case. The adjusted deadline and driving validity are independent.'},
  {id:'GDL-INTERMEDIATE-VALIDITY-EXTENSION',stage:'intermediate',title:'Intermediate weekend or holiday expiration',ruleType:'statute',status:'documented',effect:'When printed expiration falls on a weekend or legal holiday, validity extends through the fifth following business day.',sourceIds:['rsmo302178','rsmo9010']},
  {id:'GDL-PERMIT-TESTING',stage:'permit',title:'Permit examination and application',ruleType:'published_dor_guidance',status:'documented',effect:'Confirm required vision, road-sign and written tests and application requirements.',sourceIds:['dorGdlDetails','rsmo302130']},
  {id:'GDL-FULL-AGE21-EXCEPTION',stage:'full',title:'Six-year license traffic restriction exception',ruleType:'statute',status:'documented',effect:'The traffic restriction exception requires otherwise qualifying for a six-year license and full driving privileges.',sourceIds:['rsmo302177','rsmo302178']},
  {id:'GDL-184-DAY-RETEST',stage:'reinstatement',title:'Retesting after credential expiration',ruleType:'regulation',status:'documented',effect:'The inclusive 184-day examination deadline rolls forward to the next working day when necessary.',sourceIds:['csrChapter1024','rsmo9010']},
  {id:'GDL-ORDINARY-RENEWAL-WINDOW',stage:'renewal',title:'Ordinary driver license renewal window',ruleType:'regulation',status:'documented',effect:'The standard early renewal window opens 184 days before the printed expiration date.',sourceIds:['csrChapter1024']},
  {id:'GDL-EXAM-RESULT-VALIDITY',stage:'reinstatement',title:'Examination results at issuance',ruleType:'regulation',status:'documented',effect:'Evaluate each applicable result at issuance under the one-year rule and any independent earlier retest requirement.',sourceIds:['csrChapter1024']},
  {id:'GDL-REAPPLICATION-AFTER-ACTUAL-REINSTATEMENT',stage:'reinstatement',title:'Reinstatement leaves applicable reapplication outstanding',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'After actual nonchemical reinstatement, applicable issuance obligations remain until the new credential is obtained or DOR confirms resolution. Passing examinations alone does not validate a credential.',sourceIds:[]},
  {id:'GDL-RETURN-AFTER-REINSTATEMENT',stage:'return',title:'Credential return after reinstatement',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'After suspension or chemical refusal, an otherwise returnable license may be returned without GDL issuance lookbacks. An ID obtained during that loss does not independently require retesting and must be surrendered before return.',sourceIds:[]},
  {id:'GDL-NO-RENEWAL-DURING-ACTIVE-LOSS',stage:'renewal',title:'No projected ordinary renewal during active loss',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'The preview does not project ordinary renewal during active suspension or chemical refusal revocation.',sourceIds:[],note:'Older DOR driver guides described renewal processing in these circumstances. This is a confirmed project interpretation, not an express statutory prohibition.'},
  {id:'GDL-ORDINARY-RENEWAL-LOOKBACK-EXEMPTION',stage:'renewal',title:'GDL record lookbacks do not apply to ordinary renewal',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'Confirmed ordinary Intermediate renewal, including within the extended renewal period, and ordinary Under-21 Full renewal are exempt from GDL issuance lookbacks. Independent privileges and reapplication or retest obligations still apply.',sourceIds:[]},

  {
    id: 'GDL-PERMIT-MIN-AGE', stage: 'permit', title: 'Minimum age for instruction permit',
    ruleType: 'published_dor_guidance', status: 'documented',
    effect: 'First-time GDL applicants may begin the instruction-permit stage at age 15.',
    sourceIds: ['dorGdlDetails']
  },
  {
    id: 'GDL-PERMIT-HOLD-182', stage: 'intermediate', title: 'Instruction permit holding period',
    ruleType: 'published_dor_guidance', status: 'documented',
    effect: 'The instruction permit must be held for at least 182 days; DOR describes the count as beginning the day after issuance.',
    sourceIds: ['dorGdlDetails']
  },
  {
    id: 'GDL-PERMIT-HISTORY-CARRIES', stage: 'intermediate', title: 'Previously completed permit period carries forward',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'When the applicant previously graduated from the permit stage, the 182-day permit holding period is not restarted merely because a later credential was revoked or a Nondriver ID was issued.',
    sourceIds: [],
    note: 'Administrative interpretation reported by the project owner after confirmation with Missouri DOR; retain provenance and do not present as quoted statutory language.'
  },
  {
    id: 'GDL-INTERMEDIATE-AGE-16', stage: 'intermediate', title: 'Standard intermediate-license age',
    ruleType: 'statute_and_dor_guidance', status: 'documented',
    effect: 'The standard statutory Intermediate License pathway is for qualified persons ages 16 through 18, subject to the listed requirements.',
    sourceIds: ['rsmo302178', 'dorGdlDetails']
  },
  {
    id: 'GDL-INTERMEDIATE-AGE-18-20', stage: 'intermediate', title: 'DOR-confirmed Intermediate pathway for ages 18–20',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'DOR has confirmed to the project owner that an otherwise eligible 18–20-year-old may be issued an Intermediate License, including an applicant who did not previously hold one, subject to the applicable timing and other requirements.',
    sourceIds: ['rsmo302178'],
    note: 'Not the literal age range in §302.178(1). Preserve as a separately labeled administrative interpretation.'
  },
  {
    id: 'GDL-P03-ADULT-INTERMEDIATE', stage: 'intermediate', title: 'Permit-stage exemptions for Intermediate issuance at ages 18–20',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'First-time and reapplying applicants ages 18–20 at issuance need no prior permit issuance, 182-day holding period, or 40/10 supervised driving hours. Issuance lookbacks and independent examination, reinstatement and licensing requirements still apply.',
    sourceIds: ['rsmo302130', 'rsmo302171', 'rsmo302177', 'rsmo302178', 'dorGdlDetails'],
    note: 'Operational interpretation confirmed by the project owner. Linked public sources provide context.'
  },
  {
    id: 'GDL-P04-PERMIT-CONTINUITY', stage: 'intermediate', title: 'Original permit issue and preserved holding credit',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Renewal, duplicate and replacement issuance preserve original qualifying credit. Completed credit survives expiration. Expiration followed by reissuance retains original calendar counting. Use a qualifying out-of-state start accepted by Missouri DOR.',
    sourceIds: ['rsmo302130', 'rsmo302178', 'dorGdlDetails'],
    note: 'P04-01, P04-02, P04-03 and P04-09. P04-11 requires subsequent qualifying reissuance when day 182 falls during ordinary expiration.'
  },
  {
    id: 'GDL-P04-PRIVILEGE-LOSS-CREDIT', stage: 'intermediate', title: 'Cumulative qualifying days after suspension or revocation',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Preserve qualifying days already earned. Exclude the union of applicable suspension and revocation days. Ordinary expiration adds no separate deduction on confirmed reissuance pathways.',
    sourceIds: ['rsmo302178', 'dorReinstatement'],
    note: 'P04-04 and P04-05. P04-R1 counts actual restoration day for an existing qualifying permit. P04-R2 resumes on the day after mandatory new permit issuance. Linked references provide public context.'
  },
  {
    id: 'GDL-P04-TRAINING-CARRYFORWARD', stage: 'intermediate', title: 'Qualifying supervised training carries forward',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Lawful, certifiable training carries forward across renewal, expiration, loss and reissuance. Include accepted out-of-state hours. Nighttime hours count within the 40 total; evaluate the two thresholds separately.',
    sourceIds: ['rsmo302178', 'dorGdlDetails'], note: 'P04-06 and P04-10.'
  },
  {
    id: 'GDL-P04-DIRECT-INTERMEDIATE', stage: 'intermediate', title: 'Direct Intermediate graduation with an expired permit',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'With established holding and training credit, proceed directly after applicable examinations, including mandatory retesting after the adjusted 184-day deadline. Permit expiry does not establish driving authority.',
    sourceIds: ['rsmo302178', 'csrChapter1024'], note: 'P04-07 and P04-08. Public sources provide context.'
  },
  {
    id: 'GDL-INTERMEDIATE-TRAINING-40-10', stage: 'intermediate', title: 'Supervised driving hours',
    ruleType: 'statute_and_dor_guidance', status: 'documented',
    effect: 'At least 40 hours of supervised driving, including at least 10 hours at night, must be certified for the standard GDL progression.',
    sourceIds: ['rsmo302178', 'dorGdlDetails']
  },
  {
    id: 'GDL-INTERMEDIATE-ALCOHOL-12', stage: 'intermediate', title: 'Alcohol-related enforcement-contact lookback',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(1)(5) requires no alcohol-related enforcement contacts, as defined in §302.525, during the preceding 12 months for the standard Intermediate License pathway.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-INTERMEDIATE-TRAFFIC-6', stage: 'intermediate', title: 'Point-assessed traffic conviction lookback',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(1)(6) requires no nonalcohol traffic convictions for which points are assessed during the preceding six months. The app must not decide whether a particular conviction is point-assessable.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-18-WINDOW', stage: 'full_under_21', title: 'Age-18 full-license application window',
    ruleType: 'statute', status: 'documented',
    effect: 'Under §302.178(6)(1), a qualifying Intermediate Licensee may apply upon reaching age 18 or within the 30 days immediately preceding the 18th birthday, subject to the stated preceding-12-month clean-history condition.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-FULL-TRAFFIC-12', stage: 'full', title: 'Full-license traffic conviction restriction',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(6)(3) prohibits issuance until the applicant has had no point-assessed traffic convictions for 12 months before application, or until eligible to apply for a six-year license under §302.177, provided the applicant is otherwise eligible for full driving privileges.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-ALCOHOL-UNDER21', stage: 'full_under_21', title: 'Under-21 alcohol-related lookback',
    ruleType: 'published_dor_guidance', status: 'documented_dor_guidance',
    effect: 'DOR guidance says an under-21 applicant graduating to a Full License may not have an alcohol-related offense within the preceding 12 months; DOR FAQ describes the restriction for an under-21 Intermediate holder as lasting until the event is 12 months old or age 21, whichever comes first.',
    sourceIds: ['dorGdlDetails', 'dorGdlFaq'],
    note: 'Keep separate from the statutory definition of alcohol-related enforcement contact in §302.525; do not assume all contact/offense categories are interchangeable. Project-owner calculation convention (December 8, 2026): eligibility starts the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-VALID-INTERMEDIATE', stage: 'full_under_21', title: 'Valid Intermediate License for under-21 full-license graduation',
    ruleType: 'published_dor_guidance', status: 'documented_dor_guidance',
    effect: 'DOR published GDL details describe a valid Intermediate License for ordinary GDL graduation; this is not a prerequisite for the confirmed direct adult pathway.',
    sourceIds: ['dorGdlDetails', 'dorDriverGuide']
  },
  {
    id: 'GDL-AGE18-INTERMEDIATE-EXEMPTION', stage: 'full', title: 'Age-18 exemption from intermediate licensing requirements',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(8) exempts a person who has reached age 18 from intermediate licensing requirements if the person meets all other licensing requirements.',
    sourceIds: ['rsmo302178'],
    note: 'Do not treat this as an automatic waiver of an active Full License lookback. See the project-owner-confirmed direct adult pathway.'
  },
  {
    id: 'GDL-DIRECT-ADULT-FULL', stage: 'full', title: 'Direct Full License pathway at age 18–20',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'Confirmed by the project owner on December 8, 2026: an otherwise qualified applicant aged 18–20 with clear Full License lookbacks may obtain a Full License without first obtaining a permit or Intermediate License. Required examinations and ordinary licensing requirements remain.',
    sourceIds: ['rsmo302178','dorGdlDetails']
  },
  {
    id: 'GDL-AGE21-ALL-EXEMPT', stage: 'full', title: 'Age-21 exemption from all GDL requirements',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'Confirmed by the project owner on December 8, 2026: all GDL requirements, including both record lookbacks, cease at age 21. Independent reinstatement, testing and other licensing requirements are not waived.',
    sourceIds: ['rsmo302178','rsmo302177','dorGdlFaq']
  },
  {
    id: 'GDL-FULL-REINSTATEMENT', stage: 'full', title: 'Reinstatement before full-license application',
    ruleType: 'statute', status: 'documented',
    effect: 'Under §302.178(7), a person whose Intermediate License or driving privilege is suspended or revoked must have the license or privilege fully reinstated before applying for a Full License.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-REVOKED-RETEST', stage: 'reinstatement', title: 'Examination and new application after qualifying revocation',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(7) requires a person whose Intermediate License was revoked under Chapter 302 to pass the complete driver examination, apply for a new license, and pay the proper fee after reinstatement.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-NONCHEMICAL-RETEST-ALL-RELEVANT', stage: 'reinstatement', title: 'Nonchemical revocation testing after reinstatement',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'The project owner reports DOR confirmation that the described nonchemical revocation pathway requires complete knowledge and driving-skills examinations after reinstatement, including where the prior credential was a Full License.',
    sourceIds: ['rsmo302178'],
    note: 'Preserve as a DOR-confirmed administrative interpretation; do not apply chemical-refusal requirements to this category.'
  },
  {
    id: 'GDL-REAPPLICATION-LOOKBACKS', stage: 'reinstatement', title: 'Reevaluate Intermediate eligibility on a new licensing pathway',
    ruleType: 'product_logic_guardrail', status: 'project_owner_confirmed',
    effect: 'Prior Full License history does not bypass applicable Intermediate lookbacks when the applicant must retest, including the reported Nondriver ID replacement and nonchemical revocation cases. Previously completed permit history carries forward; adult exemptions still apply.',
    sourceIds: [], note: 'Project-owner clarification of December 8, 2026; confirm individual examination requirements with DOR. A Nondriver ID alone does not imply privilege loss.'
  },
  {
    id: 'GDL-NONDRIVER-ID-NOT-LOSS', stage: 'credential_history', title: 'Nondriver ID does not itself mean suspended or revoked',
    ruleType: 'product_logic_guardrail', status: 'project_owner_confirmed',
    effect: 'Selecting a Nondriver ID must not imply a suspended or revoked driving privilege. Ask separately about privilege status and prior driver credential history.',
    sourceIds: []
  },
  {
    id: 'GDL-NONDRIVER-ID-PERMIT-COEXIST', stage: 'permit', title: 'Nondriver ID and instruction permit coexistence',
    ruleType: 'regulation', status: 'documented',
    effect: 'A valid noncommercial Instruction Permit may be held with a Nondriver ID; do not state that all credentials are prohibited from coexisting.',
    sourceIds: ['csrChapter1024']
  },
  {
    id: 'GDL-POINT-CLASSIFICATION-UNKNOWN', stage: 'record_classification', title: 'Point assessability must be verified',
    ruleType: 'product_logic_guardrail', status: 'required_guardrail',
    effect: 'The calculator must not classify a traffic conviction as point-assessable. Ask the applicant to verify the record classification with DOR; if the applicant cannot verify the classification, require them to obtain the classification from DOR before presenting a definitive projection.',
    sourceIds: ['rsmo302178']
  }
];

module.exports = { RULE_CATALOG_VERSION, RULES_LAST_REVIEWED, SOURCES, RULES };
