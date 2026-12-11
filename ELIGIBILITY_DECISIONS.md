# Missouri GDL Calculator RC1 eligibility decisions

| Transaction or input | Required facts | Expected decision | Authority and regression |
|---|---|---|---|
| New Instruction Permit | DOB, active privilege or expected reinstatement | Age 15 minimum. A same-day expected reinstatement still requires confirmation. | [DOR GDL requirements](https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html). Phase 1 reinstatement fixture. |
| Traditional Intermediate issuance before age 18 | DOB, applicable permit history, 40 supervised hours including 10 at night, record dates, privilege and other licensing requirements | Age 16 minimum, 182 days where applicable, and both applicable lookbacks. Established completed permit-stage credit carries forward. Uncertain continuity stays in review under P04. | [§302.178(1)](https://revisor.mo.gov/main/OneSection.aspx?section=302.178), [DOR requirements](https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html), and carry-forward in the [rule catalog](gdl-engine/rule-catalog.js). |
| Intermediate issuance at ages 18–20 | DOB, record dates, privilege and other licensing requirements | From the 18th birthday, waive prior permit issuance, the 182-day hold and both training thresholds for first-time and reapplying applicants. Apply the six-month traffic and twelve-month alcohol lookbacks through their calendar anniversaries. Preserve independent examination, reinstatement and licensing obligations. Compare against Full issuance and any earlier supported traditional route. | P03 project-owner confirmation and [independent regression fixtures](gdl-engine/tests/p03-adult-intermediate.test.js). |
| Full License issuance | DOB, applicable privilege and traffic/alcohol record, and a valid Intermediate for an early graduation path | Standard threshold is age 18. The applicable graduation window starts 30 days earlier. Ages 18–20 can take the direct route with clear applicable lookbacks. Both GDL lookbacks cease on the 21st birthday. Independent reinstatement and licensing requirements still apply. | [§§302.177](https://revisor.mo.gov/main/OneSection.aspx?section=302.177) and [302.178(6)–(7)](https://revisor.mo.gov/main/OneSection.aspx?section=302.178), [DOR FAQ](https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html) and owner confirmations in the [rule catalog](gdl-engine/rule-catalog.js). Adult exemption and reapplication fixtures. |
| Reported current driving credential | Printed issue and expiry and active privilege | Current stages carry the reported issue date. Earlier completed stages with no supplied date have no date. New-issuance checklist gates belong to a prospective transaction. | [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178), audit A08 and A19. Phase 1 held-credential fixture. |
| Intermediate expires on weekend or legal holiday | Printed expiration and privilege | Current through the fifth business day immediately following printed expiration, inclusive, if otherwise valid. Weekday expiry has no such extension. | [§302.178(6)(2)](https://revisor.mo.gov/main/OneSection.aspx?section=302.178), [§9.010](https://revisor.mo.gov/main/OneSection.aspx?section=9.010). Phase 1 validity fixtures. |
| Retest after expiration | Printed expiration of relevant driving credential and evaluation date | Count 184 calendar days from printed expiration. Roll a weekend or legal holiday deadline forward to the next working day. The deadline is inclusive. | [12 CSR 10-24.190(2)–(3)](https://www.sos.mo.gov/cmsimages/adrules/csr/current/12csr/12c10-24.pdf#page=10), [§9.010](https://revisor.mo.gov/main/OneSection.aspx?section=9.010). Phase 1 retest fixtures. Confirm the interaction of the two extensions at a later renewal if material. |
| Active suspension or revocation | Actual status and expected full-reinstatement date, plus revocation classification where applicable | No eligible-now result before actual reinstatement. Nonchemical revocation requires a full retest. Chemical refusal alone does not automatically imply a retest. | [§302.178(7)](https://revisor.mo.gov/main/OneSection.aspx?section=302.178), [DOR reinstatement requirements](https://dor.mo.gov/driver-license/revocation-reinstatement/reinstatement-requirements.html), owner confirmations. Reapplication and Phase 1 same-day fixtures. |
| Credential history and record chronology | DOB, as-of, applicable issue, expiration and event dates | Credential issue cannot precede birth or the standard minimum issue age. A former driver license cannot be issued after the most recent Nondriver ID. A former permit may coexist with an ID. Reported events must be actual as of the calculation date. | [DOR GDL requirements](https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html), [DOR general FAQ](https://dor.mo.gov/faq/driver-license/general.html). Phase 1 chronology fixtures. |

## Resolved by project-owner confirmation

**P01 — Ordinary renewal.** A confirmed ordinary Intermediate License renewal does not require the six-month traffic or twelve-month alcohol lookback. This also applies to expiration within the applicable 184-day renewal period, including its working-day extension. A confirmed ordinary Under-21 Full License renewal bypasses both twelve-month lookbacks if complete retesting or reapplication is unnecessary. These scope decisions come from the project owner. The early renewal window and examination deadline come from [12 CSR 10-24.190](https://www.sos.mo.gov/cmsimages/adrules/csr/current/12csr/12c10-24.pdf#page=10). The five-business-day Intermediate driving-validity extension is separate under [§302.178(6)(2)](https://revisor.mo.gov/main/OneSection.aspx?section=302.178).

The Phase 2 candidate requires confirmation specific to ordinary renewal and an explicit answer about outstanding complete retesting. A printed date alone cannot establish eligibility. An expired license inside the renewal window may be renewable. An invalidated credential, active loss, or uncertain return or reapplication transaction calls for review. Graduation is evaluated independently.

**P02 — Credential return and renewal after reinstatement.** The project owner confirmed that Intermediate and Under-21 Full licenses can be returned after full reinstatement from suspension or chemical refusal without issuance lookbacks if independently returnable and free of a complete retest obligation. Chemical refusal alone does not trigger complete retesting. A Nondriver ID obtained during one of these losses does not create a retest by itself and must be surrendered before driver license return or issuance. The voluntary ID reapplication regression remains separate. After reinstatement, an expired but renewable credential uses the ordinary renewal path. If reinstatement is projected, return or later renewal remains conditional. Reapplication with complete retesting reevaluates applicable issuance requirements, including age-21 rules.

**Published-guidance discrepancy.** The project owner confirmed that the calculator will withhold ordinary renewal during active loss and will apply the working-day-adjusted deadline at the first available transaction date after reinstatement. Older published DOR guidance described renewal processing during suspension or qualifying revocations, with release of the license deferred until reinstatement. The calculator's rule is project-owner confirmation. Refer case-specific questions to DOR. [Missouri Driver Guide, older renewal guidance](https://dor.mo.gov/forms/Driver%20Guide.pdf#page=13)

**P03 — Intermediate issuance at ages 18–20.** The project owner confirmed the operational exemptions for both first-time applicants and reapplicants, including expiration-related reapplication, nonchemical revocation and voluntary Nondriver ID transitions. A chemical refusal case follows the exemption when an independent reapplication trigger applies. Preserved permit and supervised training facts remain historical evidence. A traditional pathway may remain conditional or require DOR confirmation while an adult date is calculated separately. Adult permits can be optional for supervised practice. Where Full issuance is available by the Intermediate date, the recommendation can proceed directly to Full. The 21st birthday removes GDL gates while ordinary licensing requirements remain. Public context includes [§302.130](https://revisor.mo.gov/main/OneSection.aspx?section=302.130), [§302.171](https://revisor.mo.gov/main/OneSection.aspx?section=302.171), [§302.177](https://revisor.mo.gov/main/OneSection.aspx?section=302.177), [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178) and [DOR GDL guidance](https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html).

## P04 substantially resolved by project-owner confirmation

| Decision | Applied rule |
|---|---|
| P04-01 | Ordinary renewal, duplicate and replacement preserve the original qualifying start. Use the latest issue for the current document only. |
| P04-02 | Previously completed holding credit survives expiration, including after the adjusted 184-day retesting deadline. |
| P04-03 | With subsequent reissuance, count 182 calendar days from the original qualifying issue, including days during expiration. Day 182 is the first holding-eligible day. |
| P04-04 | Preserve cumulative qualifying holding days during suspension and exclude applicable suspension days. Resume from the applicable restoration boundary. |
| P04-05 | Preserve cumulative qualifying holding days during revocation and exclude applicable revocation days. Keep independent examination and reapplication requirements. |
| P04-06 | Carry forward lawfully completed, certifiable training across renewal, expiration, suspension, revocation and reissuance. Check 40 total and 10 nighttime hours separately. Nighttime hours are included in the total. |
| P04-07 | With applicable holding, training and other eligibility satisfied, an otherwise qualified minor with a recently expired permit can graduate directly after applicable exams. |
| P04-08 | Direct graduation is also available after the adjusted 184-day deadline with applicable retesting and established holding and training credit. |
| P04-09 | Accept only the qualifying out-of-state start established by Missouri DOR. Use one qualifying start so periods are never summed. |
| P04-10 | Include documented qualifying out-of-state training accepted by DOR in the reported thresholds. |

These are project-owner confirmations. The public sources provide statutory, examination and published program context. The calculator evaluates the original start, current permit validity, retest deadline and test-result validity separately. The confirmed rules apply to the traditional Intermediate pathway. P03 retains the independent adult pathways. [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178) · [12 CSR 10-24.190](https://www.sos.mo.gov/cmsimages/adrules/csr/current/12csr/12c10-24.pdf#page=10) · [Missouri DOR GDL guidance](https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html)

## P05 confirmed decisions and remaining scope

The project owner confirmed six decisions. After actual nonchemical reinstatement, the old credential remains invalidated and applicable reapplication remains outstanding until new issuance or confirmed resolution. Under-21 applicants continue through the applicable issuance lookbacks after restoration. Passing examinations alone does not establish Valid status. A newly issued valid Instruction Permit establishes Valid for that permit while higher-stage obligations remain. Applicable examination results are checked separately at the intended or projected issuance date, including any independently confirmed earlier retest requirement. A separate nonchemical revocation requiring complete retesting continues to apply alongside chemical refusal.

The ordinary examination validity period is one year under [12 CSR 10-24.190(4)](https://www.sos.mo.gov/cmsimages/adrules/csr/current/12csr/12c10-24.pdf#page=10). The fixtures treat the anniversary as inclusive and use the date of each applicable result. A reported earlier mandatory retest date governs that component.

**P05-08 resolved by project-owner confirmation.** Require definitive answers for applicable credential validity and reapplication questions. Missing or conflicting information withholds the affected calculation and leaves independently established results available. A printed expiration date or an unanswered question does not establish validity or an active loss. Show neutral status when validity remains unconfirmed and direct applicants to DOR.

**P05-06 scope confirmed by the project owner.** Independent DOR examination orders are in scope. Track each reported order's reason, transaction, credential, applicable components, and result evidence separately from credential validity and mandatory reapplication. Sections [302.173](https://revisor.mo.gov/main/OneSection.aspx?section=302.173) and [302.291](https://revisor.mo.gov/main/OneSection.aspx?section=302.291) provide statutory context. They do not establish a blanket GDL reset in the calculator. The final transaction-specific decisions appear below.

## P06 resolved within the confirmed scope

| Decision | Policy applied |
|---|---|
| P06-01 | A valid Intermediate License has no minimum holding time before Full graduation. |
| P06-02 | First Intermediate issuance may precede Full graduation on the same day in the early window. |
| P06-03 | First-time Missouri applicants need actual Intermediate issuance before early graduation. The published DOR exception for qualifying out-of-state Full License transfers remains available. |
| P06-04 | An issued valid temporary Intermediate qualifies. An exam result or receipt does not establish issuance. |
| P06-05 | The early age window is independent of the ordinary 184-day early renewal window. |
| P06-06 | Direct graduation is available with an ordinarily renewable Intermediate expired for 184 literal days or less, subject to privilege, record and independent licensing and examination requirements. The expired document confers no driving validity. |
| P06-07 | Moot for the confirmed direct-graduation case. A separate renewal is unnecessary in that case. |
| P06-08 | Effective validity includes the statutory five-business-day extension when applicable. |
| P06-09 | Actual reinstatement, confirmed Intermediate return, then Full graduation may occur on one day. Full issuance lookbacks remain separate. |
| P06-10 | Mandatory revocation or expiration reapplication can lead to a new valid Intermediate and then Full graduation on the same day. Applicable examinations and relief of loss remain prerequisites. |

Nine operational decisions are project-owner confirmations. The early window includes the date 30 calendar days before age 18 and ends the day before the birthday. The following public sources provide statutory and administrative context. [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178) · [DOR GDL FAQs](https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html) · [DOR temporary credential guidance](https://dor.mo.gov/faq/driver-license/new-look.html) · [12 CSR 10-24.190](https://www.sos.mo.gov/cmsimages/adrules/csr/current/12csr/12c10-24.pdf#page=10)

## P07 substantially resolved by project-owner confirmation

| Decision | Applied rule |
|---|---|
| P07-01 | Use the established effective date of an applicable administrative alcohol suspension or revocation. Arrest, notice and hearing dates supply no substitute. |
| P07-02 | Use the effective date of a qualifying chemical refusal revocation. Keep mandatory testing separate. |
| P07-03 | Use the conviction date of a confirmed qualifying alcohol- or drug-impaired conviction. |
| P07-05 | For independent qualifying contacts, use the most recent controlling date. Apply a single twelve-month lookback. |
| P07-06 | Evaluate full reinstatement independently. Reinstatement adds no new alcohol lookback. |
| P07-08 | Include confirmed qualifying drug-impaired convictions and implied-consent refusals. |
| P07-09 | Include other alcohol-related offenses only with confirmed applicability. |
| P07-10 | Exclude DOR-confirmed removed or inapplicable actions individually. Keep other established qualifying actions. |
| P07-11 | A qualifying restricted privilege in lieu of suspension remains a contact. Use a DOR-confirmed date and review any current restriction separately. |
| P07-12 | Use the latest established controlling alcohol date and overall point-assessed conviction date. Use a separately established nonalcoholic date when it applies to Intermediate issuance. |

These operational decisions come from the project owner. Clearance is the day after the full calendar-month anniversary. Official references provide statutory and administrative context. [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178) · [§302.525](https://revisor.mo.gov/main/OneSection.aspx?section=302.525) · [§302.505](https://revisor.mo.gov/main/OneSection.aspx?section=302.505) · [§302.574](https://revisor.mo.gov/main/OneSection.aspx?section=302.574) · [§302.302](https://revisor.mo.gov/main/OneSection.aspx?section=302.302) · [DOR alcohol enforcement guidance](https://dor.mo.gov/driver-license/revocation-reinstatement/dwi.html)

## P08 resolved by project-owner confirmation

| Decision | Licensing anniversary for February 29 births |
|---|---|
| P08-01 | Minimum permit age follows the 15th licensing anniversary. A February 29, 2012 birth reaches age 15 on March 1, 2027. |
| P08-02 | The 18th anniversary controls adult licensing and permit-stage exemptions. For that birth date, age 18 begins March 1, 2030. |
| P08-03 | The early Full graduation window begins 30 calendar days before the confirmed 18th anniversary and ends the day before it. In the example it runs January 30 through February 28, 2030. |
| P08-04 | The age-21 exemption starts on the 21st licensing anniversary. A February 29, 2008 birth reaches it on March 1, 2029. Independent licensing requirements still apply. |
| P08-05 | Use February 29 in leap years and March 1 otherwise. Keep the recorded date of birth and ordinary birthday calculations. |

The March 1 convention is the project owner's operational confirmation. Reported expiration, exam anniversary arithmetic, holding, extensions, deadlines and calendar-month lookbacks remain governed by their own rules. [§302.130](https://revisor.mo.gov/main/OneSection.aspx?section=302.130) · [§302.171](https://revisor.mo.gov/main/OneSection.aspx?section=302.171) · [§302.177](https://revisor.mo.gov/main/OneSection.aspx?section=302.177) · [§302.178](https://revisor.mo.gov/main/OneSection.aspx?section=302.178)

## Final Phase 2 decisions

The project owner confirmed all ten decisions below. P01 through P08 are resolved within the confirmed project scope. The public sources in the rule catalog provide statutory, regulatory and published DOR context. The transaction details in this table are attributed to the owner's reconciliation.

| Decision | Confirmed rule |
|---|---|
| P04-11 | Require a subsequent qualifying permit when day 182 falls during ordinary expiration. Preserve elapsed credit and the direct-graduation exception for holding completed before expiration. Projected issuance leaves the prerequisite outstanding. |
| P04-R1 | Count the day an existing qualifying permit is actually restored. Exclude loss days before restoration and the union of overlapping losses. |
| P04-R2 | After mandatory new permit issuance, resume on the following day. Preserve prior days and training. Exclude loss, the post-restoration issuance gap and the issuance day. |
| P05-06A | Preserve ordinary renewal when DOR expressly confirms that transaction despite independent exams. Require DOR acceptance of all applicable components. |
| P05-06B | Preserve credential return when DOR confirms returnability with independent exams after actual full reinstatement. Apply separate mandatory reapplication triggers when established. |
| P05-06C | Preserve independently established validity while an order is pending. Apply effective DOR disposition and confirm status when a deadline passes without a known disposition. |
| P06-11 | Allow direct early graduation through the adjusted renewal deadline, inclusive. Keep printed expiration, driving validity and examination thresholds separate. |
| P07-04 | Use the latest applicable controlling date across independently qualifying actions, including actions arising from the same incident. |
| P07-07 | Use nonalcoholic point-assessed convictions for Intermediate. Use all applicable point-assessed convictions for Full. Keep alcohol enforcement contacts separate. |
| P07-13 | Use the DOR-recognized effective date of the qualifying administrative action when restricted privilege replaces ordinary suspension. Keep restricted privilege separate from full reinstatement. |

Review remains for applicant-specific missing or conflicting evidence, an unclear controlling DOR disposition, and unconfirmed processing precedence where separate permit and Intermediate transactions could fall on the same day.


See the [historical RC7.2 audit](Missouri_GDL_RC72_Accuracy_and_UX_Audit.md#3-policy-questions-to-settle-do-not-reinterpret-established-rules) for the original questions. P05 still governs unresolved document and examination obligations after actual reinstatement. The holiday implementation follows §9.010, including Monday when the statutory holiday falls on Sunday. Office-specific closures, Saturday-Friday office observance, and exceptional proclamations require confirmation before being treated as legal holidays.
