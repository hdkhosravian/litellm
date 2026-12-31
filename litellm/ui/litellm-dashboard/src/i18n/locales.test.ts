import i18next from "i18next";
import { describe, expect, it } from "vitest";

import { localizedCount } from "./formats";
import i18n from "./i18n";
import en from "./locales/en.json";
import fa from "./locales/fa.json";

type Messages = { readonly [key: string]: string | Messages };

const isGroup = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const leaves = (node: Messages, prefix: string): ReadonlyArray<readonly [string, unknown]> =>
  Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isGroup(value) ? leaves(value, path) : [[path, value] as const];
  });

const pluralCounterpart = (key: string): string | null => {
  if (key.endsWith("_one")) return `${key.slice(0, -"_one".length)}_other`;
  if (key.endsWith("_other")) return `${key.slice(0, -"_other".length)}_one`;
  return null;
};

const entries = leaves(en, "");
const keys = new Set(entries.map(([key]) => key));

describe("en.json", () => {
  it("has a non-empty string at every leaf", () => {
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.filter(([, value]) => typeof value !== "string" || value === "").map(([key]) => key)).toEqual([]);
  });

  it("only uses placeholders named like identifiers, with an optional lowercase format", () => {
    expect(entries.some(([, value]) => String(value).includes("{{"))).toBe(true);
    const malformed = entries.filter(([, value]) => {
      const text = String(value);
      const wellFormed = text.match(/\{\{[A-Za-z_][A-Za-z0-9_]*(?:, [a-z]+)?\}\}/g)?.length ?? 0;
      return text.split("{{").length - 1 !== wellFormed || text.split("}}").length - 1 !== wellFormed;
    });
    expect(malformed.map(([key]) => key)).toEqual([]);
  });

  it("pairs every _one key with an _other key and back", () => {
    expect([...keys].some((key) => pluralCounterpart(key) !== null)).toBe(true);
    const unpaired = [...keys].filter((key) => {
      const counterpart = pluralCounterpart(key);
      return counterpart !== null && !keys.has(counterpart);
    });
    expect(unpaired).toEqual([]);
  });

  it("is what the i18n instance resolves keys from", () => {
    expect(i18n.t("workflows.drawer.eventCount", { count: 2 })).toBe("2 events");
  });
});

const markers = (text: string) =>
  (
    text.match(
      /\{\{[^}]+\}\}|<\/?[\w-]+[^>]*>|\$t\([^)]+\)|https?:\/\/[^\s<>"\]}()،؛؟]+|`[^`]+`|\{\w+\}|\b[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)+\b/g,
    ) ?? []
  ).sort();

const compatible = (source: string, value: unknown) =>
  typeof value === "string" &&
  /[^\s\p{Cf}]/u.test(value) &&
  JSON.stringify(markers(value)) === JSON.stringify(markers(source));

describe("fa.json", () => {
  it("distinguishes publishing a policy for testing from activating it in production in Persian", () => {
    const { versionsSidebar, page } = fa.policies.flowBuilder;
    expect(versionsSidebar.publish).toBe("انتشار");
    expect(versionsSidebar.publishHint).toContain("پیش از فعال‌سازی در محیط عملیاتی");
    expect(versionsSidebar.promote).toBe("فعال‌سازی در محیط عملیاتی");
    expect(versionsSidebar.promoteHint).toContain("فراخوانی این سیاست با نام آن");
    expect(page.toasts.versionPublished).toContain("محیط آزمایش");
    expect(page.toasts.versionPromoted).toContain("در محیط عملیاتی فعال شد");
    expect(versionsSidebar.silentMirroring.description).toContain("بدون مسدود کردن درخواست‌ها");
  });

  it("distinguishes clearing a header field from adding a static header in Persian MCP settings", () => {
    const headers = fa.mcpServers.permissionManagement.staticHeaders;
    expect(headers.label).toBe("سرآیندهای ثابت");
    expect(headers.clearHeaderName).toBe("پاک کردن نام سرآیند");
    expect(headers.clearHeaderValue).toBe("پاک کردن مقدار سرآیند");
    expect(headers.add).toBe("افزودن سرآیند ثابت");
  });

  it("preserves HTTP examples and names static header controls in the Persian agent form", () => {
    const { staticHeaders, authHeaders } = fa.agents.formFields;
    expect(authHeaders.forwardHeadersPlaceholder).toContain("x-api-key, Authorization");
    expect(staticHeaders.valuePlaceholder).toContain("Bearer token123");
    expect(staticHeaders.errors.valueRequired).toContain("مقدار سرآیند");
    expect(authHeaders.staticHeaders).toBe("سرآیندهای ثابت");
    expect(staticHeaders.add).toBe("افزودن سرآیند ثابت");
    expect(staticHeaders.remove).toBe("حذف سرآیند ثابت");
  });

  it("distinguishes a deleted agent from an unreadable proposal in Persian", () => {
    const { gone, stale, noDiff } = fa.agents.changes;
    expect(gone).toContain("پس از ثبت این پیشنهاد حذف شده است");
    expect(stale).toContain("دیگر نمی‌توان پیشنهاد را تأیید کرد");
    expect(noDiff).toContain("فقط می‌توانید پیشنهاد را رد کنید");
  });

  it("labels guardrail latency as an average in the Persian overview, table and per-run details", () => {
    const { overview, detail } = fa.guardrailsMonitor;
    expect(overview.metrics.avgLatency).toBe("میانگین تأخیر افزوده");
    expect(overview.columns.avgLatency).toBe(overview.metrics.avgLatency);
    expect(detail.metrics.avgLatency).toBe(overview.metrics.avgLatency);
    expect(detail.metrics.perRequest).toBe("میانگین هر اجرا");
  });

  it("distinguishes pending MCP rejection from the immediate removal of a live server in Persian", () => {
    const dialog = fa.mcpServers.submissionsTab.confirmDialog;
    expect(dialog.rejectTitle).toBe("رد درخواست سرور MCP");
    expect(dialog.rejectBody).toContain("درخواست");
    expect(dialog.rejectBodyLive).toContain("بلافاصله از پروکسی خارج می‌شود");
    expect(dialog.approveBody).toContain("سرور فعال می‌شود");
  });

  it("distinguishes a temporary discovery pause, cancellation and timeout in Persian", () => {
    const { status, failure } = fa.agents.discovery;
    expect(status.paused).toContain("موقت");
    expect(status.cancelled).toContain("لغو");
    expect(failure.timeout).toContain("مهلت");
    expect(status.throttled).toContain("{{time}}");
  });

  it("matches the English catalog and preserves formatting, links, code, and references", () => {
    const translations = new Map(leaves(fa, ""));
    expect([...translations.keys()].sort()).toEqual([...keys].sort());
    expect(entries.filter(([key, source]) => !compatible(String(source), translations.get(key)))).toEqual([]);
  });

  it.each([
    ["{user_id}", "user_id"],
    ["pre_call", "post_call"],
    ["cache_control and cache_control", "cache_control"],
    ["Label", "\u200c"],
    ["{{n}} {{n}}", "{{n}}"],
    ["{{n, usd}}", "{{n, number}}"],
    ["<link>Help</link>", "<link>راهنما"],
    ["$t(shell.name)", "$t(shell.other)"],
    ["https://example.com", "https://example.org"],
    ["`--help`", "`help`"],
  ])("rejects a damaged translation of %s", (source, value) => {
    expect(compatible(source, value)).toBe(false);
  });

  it("keeps duration examples in the syntax accepted by the dashboard", () => {
    const examples = (text: string) => text.match(/\b\d+(?:mo|[smhdw])\b/g) ?? [];
    const fields = [
      [en.regenerateKeyModal.validation.duration, fa.regenerateKeyModal.validation.duration],
      [en.keyLifecycleSettings.expireHint, fa.keyLifecycleSettings.expireHint],
      [en.customerPortal.budgetEditor.invalidPeriod, fa.customerPortal.budgetEditor.invalidPeriod],
      [en.chat.keysPanel.validation.gracePeriod, fa.chat.keysPanel.validation.gracePeriod],
    ];
    for (const [source, translated] of fields) {
      expect(examples(translated)).toEqual(examples(source));
    }
  });

  it("interpolates Persian workflow counts without exposing plural suffixes", async () => {
    const instance = i18next.createInstance();
    await instance.init({ lng: "fa", fallbackLng: false, resources: { fa: { translation: fa } } });
    for (const count of [0, 1, 2, 1.5]) {
      expect(instance.t("workflows.drawer.eventCount", { count })).toBe(`${count} رویداد`);
    }
  });

  it("localizes discovery, Lens and MCP counts while selecting plurals numerically", async () => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: "fa",
      fallbackLng: false,
      resources: { fa: { translation: fa }, en: { translation: en } },
    });
    expect(instance.t("agents.discovery.ago.minutes", localizedCount(instance.t, 12))).toBe("۱۲ دقیقه پیش");
    expect(instance.t("lensSpendInsights.takeaway.cycle.up", localizedCount(instance.t, 1.5))).toContain("۱٫۵ ساعت");
    const name = instance.t("lensSpendInsights.takeaway.selection");
    for (const [count, digits] of [
      [1, "۱"],
      [2, "۲"],
    ] as const) {
      const values = { name, ...localizedCount(instance.t, count) };
      expect(instance.t("lensSpendInsights.takeaway.prs.up", values)).toBe(
        `برای افراد انتخاب‌شده، ${digits} PR بیشتر ادغام شد.`,
      );
      expect(instance.t("lensSpendInsights.takeaway.prs.down", values)).toBe(
        `برای افراد انتخاب‌شده، ${digits} PR کمتر ادغام شد.`,
      );
    }
    expect(instance.t("mcpServers.catalog.addedForGroups", localizedCount(instance.t, 1234))).toContain("۱٬۲۳۴ گروه");
    await instance.changeLanguage("en");
    expect(instance.t("mcpServers.catalog.addedForGroups", localizedCount(instance.t, 1))).toBe(
      "Installed for 1 group",
    );
    expect(instance.t("mcpServers.catalog.addedForGroups", localizedCount(instance.t, 2))).toBe(
      "Installed for 2 groups",
    );
  });

  it("identifies the exact deletion scope and warns that keys stop working immediately", () => {
    const bulk = fa.apiKeys.virtualKeysTable.bulkDelete;
    expect(bulk.message).toContain("فقط کلیدهای فهرست بالا");
    expect(bulk.warning).toContain("بلافاصله");
    expect(bulk.warning).toContain("قابل بازگشت نیست");
    expect(fa.keyDetail.keyInfoView.deleteModal.alert).toContain("بلافاصله قطع می‌شود");
  });

  it("distinguishes reversible alert dismissal and hidden notices from deletion", () => {
    const { bulk, status, migrationDetail } = fa.alerts;
    expect(bulk.dismiss).toContain("نادیده");
    expect(bulk.description).toContain("بارگیری نکرده‌اید");
    expect(bulk.description).toContain("دوباره باز کنید");
    expect(status.dismissed).toContain("نادیده");
    expect(migrationDetail.dismiss).toContain("نادیده");
    expect(fa.agents.cardDiscovery.dismissError).toContain("بستن");
    expect(fa.policies.panel.dismissAlert).toContain("بستن");
    expect(fa.userBanner.dismiss).toContain("بستن");
    expect(fa.adminPanel.userBannerSettings.description).toContain("با تغییر محتوا");
  });

  it("names the send action in Persian before a message has been sent", () => {
    const labels = [
      fa.prompts.conversation.input.send,
      fa.chatComposer.sendMessage,
      fa.playground.chat.composer.send,
      fa.playground.compare.input.send,
    ];
    for (const label of labels) {
      expect(label).toBe("ارسال پیام");
    }
  });

  it("distinguishes request outcomes and token directions in Persian usage summaries", () => {
    const { statStrip, keyActivity, entityUsage, pageView } = fa.usage;
    expect(statStrip.successfulCount).toContain("<count/> موفق");
    expect(statStrip.failedCount).toContain("<count/> ناموفق");
    expect(statStrip.tokenPopover.inputTokens).toContain("ورودی");
    expect(statStrip.tokenPopover.outputTokens).toContain("خروجی");
    expect(keyActivity.stats.tokensHint).toContain("{{input}} ورودی");
    expect(keyActivity.stats.tokensHint).toContain("{{output}} خروجی");
    expect(keyActivity.stats.ok).toBe("موفق");
    expect(pageView.tabs.keyActivity).toContain("کلیدها");
    expect(entityUsage.tabs.keyActivity).toBe(pageView.tabs.keyActivity);
  });

  it("separates model retirement reminders from the free performance alert limit", () => {
    const { inbox, migrationDetail, monitoring, emailSetup } = fa.alerts;
    expect(inbox.columns.deprecation).toContain("پایان پشتیبانی");
    expect(migrationDetail.summary.deprecation).toBe(inbox.columns.deprecation);
    expect(monitoring.freeNote).toContain("هشدارهای پایان پشتیبانی از مدل‌ها نامحدود");
    expect(monitoring.freeNote).toContain("۵ هشدار رایگان");
    expect(monitoring.enterprise).toContain("Enterprise");
    const reminders = emailSetup.steps.reminders.description;
    const event = fa.loggingAndAlerts.emailEvents.descriptions.modelDeprecations;
    for (const message of [reminders, event]) {
      expect(message).toContain("صاحبان کلیدهای مرتبط و مدیران تیم");
      expect(message).toContain("۳۰ روز و ۱ روز پیش از پایان پشتیبانی");
    }
    expect(event).toContain("به‌طور پیش‌فرض غیرفعال");
    expect(reminders).toContain("مدیران درگاه");
  });

  it("distinguishes reversible blocking from deletion and identifies the deactivated account", () => {
    const dialog = fa.keyDetail.keyInfoView.blockDialog;
    expect(dialog.blockDescription).toContain("401");
    expect(dialog.blockDescription).toContain("کلید حذف نمی‌شود");
    expect(fa.apiKeys.keyTableColumns.status.scimBlockedTooltip).toContain("حساب کاربری مالک کلید");
  });

  it("distinguishes group-only access from an unrestricted team model list in Persian", () => {
    const { modelAccess, teamInfo } = fa.teams;
    expect(modelAccess.noDefault.tooltip).toContain("هیچ مدلی مستقیماً");
    expect(modelAccess.noDefault.tooltip).toContain("فقط از طریق گروه‌های دسترسی");
    expect(modelAccess.allProxy.emptyListTooltip).toContain("همهٔ مدل‌های پروکسی");
    expect(teamInfo.editForm.modelsDescription).toContain("حفظ می‌شود");
  });

  it("explains temporary team budgets and separate email alerts in Persian", () => {
    const { editForm, editMember } = fa.teams.teamInfo;
    expect(editMember.tempBudgetIncreaseTooltip).toContain("پس از انقضا");
    expect(editMember.tempBudgetIncreaseTooltip).toContain("بودجهٔ دائمی تغییر نمی‌کند");
    expect(editForm.teamBudgetAlerts.bothConfigured).toContain("دو ایمیل");
    expect(editForm.perModelBudgetHint).toBe(fa.teams.page.create.fields.modelMaxBudgetHint);
    expect(editForm.perModelBudgetHint).toContain("سقف مشترک");
    expect(fa.teams.ssoSettings.fields.budgetDuration.description).toBe("دورهٔ بازنشانی بودجهٔ تیم را مشخص کنید.");
  });

  it("reports completed and partial team budget resets as outcomes in Persian", () => {
    const { toasts } = fa.teams.resetMemberBudgets;
    for (const text of [toasts.partiallyReset_one, toasts.partiallyReset_other]) {
      expect(text).toContain("{{attempted}} نفر از {{count}} عضو");
    }
    for (const text of [toasts.reset_one, toasts.reset_other]) {
      expect(text).toContain("{{count}} عضو");
      expect(text).toContain("بازگردانده شد");
    }
  });

  it("requires finite nonnegative budgets and distinguishes the two reset policies", () => {
    const keys = fa.apiKeys.virtualKeysTable.bulkEdit;
    const team = fa.teams.virtualKeysTable.bulkActions;
    expect(keys.invalidBudget).toContain("متناهی و بزرگ‌تر از یا برابر با صفر");
    expect(team.invalid.budget).toBe(keys.invalidBudget);
    expect(keys.descriptions.budget).toContain("دورهٔ بازنشانی انتخاب‌شده");
    expect(team.descriptions.budget).toContain("دورهٔ بازنشانی هر کلید تغییر نمی‌کند");
  });

  it("separates cancellation from revoking a stored MCP credential", () => {
    const dialog = fa.mcpServers.serverUserCredentialsPanel.revokeDialog;
    expect(dialog.cancel).toBe("انصراف");
    expect(dialog.confirm).toContain("ابطال");
    expect(dialog.target).toContain("حذف می‌شود");
    expect(dialog.consequence).toContain("دوباره متصل نشود");
    const chat = fa.chat.mcpCredentialsTab.revokeConfirm;
    expect(chat.cancel).toBe(dialog.cancel);
    expect(chat.confirm).toBe("ابطال اتصال");
    expect(chat.description).toContain("OAuth");
  });

  it("reports missing usage without implying an access restriction", () => {
    expect(fa.usage.export.report.empty).toContain("مصرفی ثبت نشده است");
    expect(fa.costOptimization.cacheLeakage.empty).toContain("مصرفی ثبت نشده است");
  });

  it("preserves rollover rules for members and users", () => {
    const member = fa.teams.memberTab.columns.currentPeriodSpend.tooltip;
    expect(member).toContain(fa.budgetSchedule.rolloverNote);
    expect(member).toContain(fa.budgetSchedule.neverResets.label);
    expect(fa.users.editView.fields.rolloverCapHint).toContain("برای غیرفعال کردن انتقال مانده");
  });

  it("uses the Persian subpath setting consistently in the route preview and both forms", () => {
    const { addPassThrough, passThroughInfo, routePreview } = fa;
    const label = addPassThrough.route.includeSubpaths;
    expect(label).toContain("زیرمسیرها");
    expect(passThroughInfo.form.includeSubpath).toBe(label);
    expect(passThroughInfo.settings.includeSubpath).toBe(label);
    expect(passThroughInfo.overview.includeSubpath).toBe(label);
    expect(routePreview.subpathHint).toContain(label);
    expect(routePreview.yourEndpointWithSubpath).toContain("زیرمسیر");
    expect(routePreview.subpathAppended).toContain("{{path}}");
  });

  it("names the Persian emergency stop consistently and warns about its irreversible webhook effects", () => {
    const { dangerZone, formFields, dynamicFields, killSwitchFields } = fa.agents;
    expect(dangerZone.killSwitch).toBe("توقف اضطراری");
    expect(formFields.killSwitch).toBe(dangerZone.killSwitch);
    expect(dynamicFields.killSwitch).toBe(dangerZone.killSwitch);
    expect(killSwitchFields.webhookUrl.hint).toContain(dangerZone.killSwitch);
    expect(dangerZone.fire).toContain(dangerZone.killSwitch);
    expect(dangerZone.confirm.title).toContain("{{name}}");
    expect(dangerZone.confirm.outageDescription).toContain("{{method}} {{url}}");
    expect(dangerZone.confirm.outageDescription).toContain("قابل بازگشت نیست");
    expect(dangerZone.toasts.fired).toContain("HTTP {{status}}");
  });

  it("distinguishes public artifact links from signed-in audiences in Persian", () => {
    const { browse, visibilityHelp } = fa.artifacts;
    expect(visibilityHelp.public).toContain("بدون ورود به حساب");
    expect(visibilityHelp.public).toContain("لینک");
    expect(visibilityHelp.everyone).toContain("وارد این درگاه");
    expect(visibilityHelp.everyone).toContain(browse.explore);
    expect(visibilityHelp.org).toContain("اعضای سازمان");
    expect(visibilityHelp.org).toContain("وارد حساب");
    expect(visibilityHelp.org).toContain("لینک");
  });

  it("identifies the resource and recipient in Persian access group hints", () => {
    const { agents, createKey, teams } = fa;
    const settings = agents.info.settings.mcpServers.hint;
    const fields = teams.page.create.fields;
    const hints = [
      [agents.addForm.entitlements.mcpServers.hint, "سرورهای MCP", "این عامل"],
      [settings, "سرورهای MCP", "این عامل"],
      [createKey.mcpServers.tooltip, "سرورهای MCP", "این کلید"],
      [createKey.agents.tooltip, "عامل‌ها", "این کلید"],
      [fields.mcpServers.hint, "سرورهای MCP", "این تیم"],
      [fields.agents.hint, "عامل‌ها", "این تیم"],
    ];
    for (const [hint, resource, recipient] of hints) {
      expect(hint).toContain(`${resource} یا گروه‌های دسترسی`);
      expect(hint).toContain(recipient);
      expect(hint).not.toMatch(/دسترسی(?:‌ها)?\s+دسترسی/);
    }
    expect(settings).toContain("کلیدهای متصل به این عامل فقط به سرورهایی");
  });

  it("distinguishes budget intervals and reversible controls from service restarts in Persian", () => {
    const { columns, filters, filterLabels } = fa.budgets.table;
    expect([columns.reset, filters.reset, filterLabels.reset]).toEqual(Array(3).fill("دورهٔ بازنشانی"));
    expect(fa.teams.memberPermissions.reset).toBe("لغو تغییرات");
    expect(fa.shared.dataTable.sortHeader.reset).toBe("حذف مرتب‌سازی");
    expect(fa.teams.memberSpendBudgetCell.resets).toBe("بازنشانی در {{date}} UTC");
    expect(fa.caching.coordinationRedis.restartNote).toContain("راه‌اندازی مجدد پروکسی");
  });

  it("explains when previously published items stop being public in Persian", () => {
    const { step1, step2 } = fa.claudeCodePlugins.makePublic;
    for (const message of [step1.description, step2.note]) {
      expect(message).toContain("همهٔ کاربران");
      expect(message).toContain("لغو می‌شود");
    }
    expect(fa.publicModelHub.notListed.description).toContain("انتشار آن لغو شده باشد");
  });

  it("recommends OAuth Delegate for callers who still need LiteLLM authentication in Persian", () => {
    const { title, description } = fa.mcpServers.truePassthroughWarning;
    expect(title).toContain("احراز هویت LiteLLM را برای این سرور غیرفعال می‌کند");
    expect(description).toContain("گزینهٔ OAuth Delegate را انتخاب کنید");
    expect(description).toContain("بدون کلید LiteLLM");
    expect(description).toContain("سرآیند Authorization درخواست‌کننده بدون تغییر");
    expect(description).toContain("محدودیت نرخ درخواست و ثبت هزینه برای هر کلید و هر تیم اعمال نمی‌شود");
    expect(description).toContain("احراز هویت درخواست‌کنندگان بر عهدهٔ سرور بالادستی است");
  });

  it("distinguishes net savings from actual spend and baseline estimates in Persian", () => {
    const { promptCachingRequests, autoRouter, usage, promptCompression } = fa.costOptimization;
    expect(promptCachingRequests.columns.netSavings).toBe("صرفه‌جویی خالص");
    expect(promptCachingRequests.description).toContain("خواندن از کش یا نوشتن در آن");
    expect(usage.savings.runningTotal).toBe("مجموع صرفه‌جویی تا این لحظه");
    expect(autoRouter.hero.baselineSpend).toBe("هزینهٔ برآوردی مبنا");
    expect(promptCompression.overview.title).toContain("Headroom");
  });

  it("labels router turns and cache groups as counts in Persian", () => {
    const { caching } = fa.costOptimization.autoRouter;
    expect(caching.columns.bucket).toBe("دسته");
    expect(caching.columns.turns).toBe("نوبت‌ها");
    expect(caching.turnsMeasured).toBe("<total/> نوبت اندازه‌گیری شد");
    expect(fa.costOptimization.routerSummary.columns.saved).toContain("صرفه‌جویی");
  });

  it("explains Persian shadow evaluation verdicts and per-target charges", () => {
    const { slices, verdict, previous, start } = fa.costOptimization.shadowEval;
    expect(slices.ties).toBe("نتایج مساوی");
    expect(verdict.tie).toBe("مساوی");
    expect(previous.viewResults).toBe("مشاهدهٔ نتایج");
    expect(start.budget.suffix).toContain("برای هر هدف");
    for (const text of [start.description.forward, start.description.reverse]) {
      expect(text).toContain("هر هدف بودجهٔ جداگانه دارد");
      expect(text).toContain("به کاربران نمایش داده نمی‌شود");
      expect(text).toContain("هزینهٔ فراخوانی‌های داور");
    }
    expect(start.description.forward).toContain("پاسخ مسیریاب");
    expect(start.description.reverse).toContain("پاسخ مدل مبنا");
  });

  it("distinguishes denied clients from removing an MCP allowlist in Persian", () => {
    const clients = fa.mcpServers.networkSettings.allowedClients;
    expect(clients.title).toBe("کلاینت‌های مجاز");
    for (const warning of [clients.malformedWarning, clients.emptyWarning]) {
      expect(warning).toContain("هیچ کلاینتی اجازهٔ دسترسی ندارد");
      expect(warning).toContain("فهرست را خالی بگذارید و ذخیره کنید");
      expect(warning).toContain("همهٔ کلاینت‌ها مجاز شوند");
    }
    expect(clients.hint).toContain("۴۰۳");
    expect(clients.description).toContain("litellm_jwtauth.mcp_client_id_jwt_field");
    expect(fa.mcpServers.utils.networkAccess.internalOnly.label).toBe("فقط شبکهٔ داخلی");
  });

  it("keeps the two upstream authorization headers distinct in Persian MCP guidance", () => {
    const { upstreamTokenHeaderField, permissionManagement } = fa.mcpServers;
    expect(upstreamTokenHeaderField.tooltip).toContain("Authorization: Bearer <token>");
    expect(upstreamTokenHeaderField.tooltip).toContain("درگاه API توکن را از سرآیند esb-oauth");
    expect(upstreamTokenHeaderField.tooltip).toContain("سرآیند ثابت Authorization");
    const passthrough = permissionManagement.oauthPassthrough.tooltip;
    expect(passthrough).toContain(permissionManagement.extraHeaders.label);
    expect(passthrough).toContain("/.well-known/oauth-protected-resource");
    expect(passthrough).toContain("None");
    expect(passthrough).toContain("401");
    expect(passthrough).toContain("403");
  });

  it("points Persian OAuth users to the visible save action in each MCP form", () => {
    const { createMcpServer, serverEdit } = fa.mcpServers;
    expect(createMcpServer.toasts.oauthAuthorized).toContain(`«${createMcpServer.actions.submit}»`);
    expect(serverEdit.toasts.oauthAuthorized).toContain(`«${serverEdit.actions.save}»`);
    expect(createMcpServer.toasts.oauthAuthorized).toContain("ذخیرهٔ تنظیمات");
    expect(serverEdit.toasts.oauthAuthorized).toContain("ذخیرهٔ اطلاعات احراز هویت");
  });

  it("distinguishes AWS access key IDs from secrets in both Persian MCP forms", () => {
    const { awsSigV4Fields: fields, serverEdit } = fa.mcpServers;
    for (const form of [fields, serverEdit.aws]) {
      expect(form.accessKeyId.label).toBe("شناسهٔ کلید دسترسی AWS");
      expect(form.accessKeyId.tooltip).toContain("boto3");
      expect(form.accessKeyId.tooltip).toContain("IAM");
      expect(form.secretAccessKey.label).toBe("کلید دسترسی مخفی AWS");
      expect(form.secretAccessKey.tooltip).toContain(form.accessKeyId.label);
    }
    expect(fields.accessKeyId.requiredWithSecret).toContain(fields.accessKeyId.label);
    expect(fields.secretAccessKey.requiredWithAccessKey).toContain(fields.secretAccessKey.label);
  });

  it("explains MCP per-call overrides and default pricing in Persian", async () => {
    const instance = i18next.createInstance();
    await instance.init({ lng: "fa", fallbackLng: false, resources: { fa: { translation: fa } } });
    const cost = "0.0125";
    const toolName = "send_email";
    const { serverCostConfig, serverCostDisplay } = fa.mcpServers;
    expect(serverCostConfig.toolCosts.tooltip).toContain("جایگزین نرخ پیش‌فرض");
    expect(serverCostConfig.toolCosts.tooltip).toContain("اگر این فیلد را خالی بگذارید، نرخ پیش‌فرض اعمال می‌شود");
    expect(serverCostDisplay.noConfig).toContain("هزینهٔ هر فراخوانی ابزار صفر دلار است");
    const unit = "0.0125 دلار برای هر فراخوانی";
    expect(instance.t("mcpServers.serverCostConfig.summary.toolCost", { cost, toolName })).toBe(
      `• send_email: ${unit}`,
    );
    expect(instance.t("mcpServers.serverCostDisplay.costPerQuery", { cost })).toBe(unit);
    for (const key of ["serverCostConfig.summary.defaultCost", "serverCostDisplay.summaryDefaultCost"] as const) {
      expect(instance.t(`mcpServers.${key}`, { cost })).toBe(`• هزینهٔ پیش‌فرض: ${unit}`);
    }
  });

  it("distinguishes MCP server access for keys from network exposure in Persian", () => {
    const { permissionManagement, serverView } = fa.mcpServers;
    const { allowAllKeys, internalNetworkOnly, delegateAuth } = permissionManagement;
    expect(allowAllKeys.label).toContain("دسترسی همهٔ کلیدها");
    expect(serverView.settings.fields.allowAllKeys).toBe(allowAllKeys.label);
    expect(internalNetworkOnly.tooltip).toContain("public_mcp_servers");
    expect(internalNetworkOnly.tooltip).toContain("احراز هویت");
    expect(delegateAuth.label).toContain("واگذاری احراز هویت");
    expect(delegateAuth.tooltip).toContain("oauth2");
  });

  it("identifies trusted tenants and the separators accepted by the Persian agent identity form", () => {
    const { tenant, requiredRoles, okta, clientId, servicePrincipal } = fa.agents.identityFields;
    expect(tenant.label).toContain("مستأجر");
    expect(requiredRoles.description).toContain("(,)");
    expect(okta.requiredScopes.description).toContain("فاصله");
    expect(clientId.description).toContain("<registrations>App registrations</registrations>");
    expect(servicePrincipal.description).toContain("<enterprise>Enterprise applications</enterprise>");
    expect(servicePrincipal.description).toContain("Object ID");
  });

  it("distinguishes input and output token prices in the Persian agent form and cost summary", () => {
    const { costView, formConfig } = fa.agents;
    expect(costView.inputCostPerToken).toBe("هزینهٔ هر توکن ورودی");
    expect(costView.outputCostPerToken).toBe("هزینهٔ هر توکن خروجی");
    expect(formConfig.fields.inputCostPerToken.label).toBe(`${costView.inputCostPerToken} (دلار)`);
    expect(formConfig.fields.outputCostPerToken.label).toBe(`${costView.outputCostPerToken} (دلار)`);
  });

  it("distinguishes input and output token prices in the Persian model table", () => {
    const costs = fa.modelsAndEndpoints.modelsTableColumns.costs;
    expect(costs.input).toBe("ورودی");
    expect(costs.output).toBe("خروجی");
  });

  it("explains the one-hour write fallback and zero-cost exception in both model forms", () => {
    const add = fa.addModel.advancedSettings;
    const edit = fa.modelInfoEditForm.fields.cacheWriteCost1h;
    expect(add.cacheWriteCost1hPlaceholder).toBe(edit.placeholder);
    for (const hint of [add.cacheWriteCost1hHint, edit.description]) {
      expect(hint).toContain("هزینهٔ نوشتن در کش صفر باشد، نرخ صفر است");
      expect(hint).toContain("دو برابر هزینهٔ ورودی و ۱٫۶ برابر هزینهٔ نوشتن در کش");
    }
  });

  it("requests only the viewer role when budget access is denied", () => {
    const viewer = fa.utils.roles.adminViewer;
    expect(viewer).toContain("فقط‌خواندنی");
    expect(fa.budgets.table.errorState.forbiddenDescription).toContain(viewer);
    expect(fa.adminPanel.ssoSettings.roles.proxyAdminViewer).toBe(viewer);
  });

  it("keeps the blocking prerequisite and the logging warning for disabled callbacks", () => {
    const hint = fa.customerPortal.common.blockHint;
    expect(hint).toContain("فقط زمانی");
    expect(hint).toContain("blocked_user_check");
    expect(hint).toContain("litellm_settings.callbacks");
    const callbacks = fa.teams.loggingSettings.disabledCallbacks;
    expect(callbacks.label).toBe(fa.loggingSettingsView.disabledCallbacks);
    for (const warning of [callbacks.help, callbacks.tooltip]) {
      expect(warning).toContain("هیچ داده‌ای از گزارش‌های این کلید به آن‌ها ارسال نمی‌شود");
    }
  });

  it("keeps the warning about secrets in exported metadata", () => {
    expect(fa.usage.export.modal.includeMetadataNote).toContain("شناسایی همهٔ اطلاعات محرمانه تضمین‌شده نیست");
  });
});
