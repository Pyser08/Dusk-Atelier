// 자동 생성(node tools/build-addons.mjs) — 고치지 마세요. 애드온이 쓰는 코어 모듈을 이름으로 넘겨 준다.
import * as m0 from "./data/addcharacter.js";
import * as m1 from "./data/addons.js";
import * as m2 from "./data/addonscope.js";
import * as m3 from "./data/addonsdk.js";
import * as m4 from "./data/apiread.js";
import * as m5 from "./data/assetfix.js";
import * as m6 from "./data/assetfolders.js";
import * as m7 from "./data/boxplace.js";
import * as m8 from "./data/cachepopup.js";
import * as m9 from "./data/cellar.js";
import * as m10 from "./data/cellarbackup.js";
import * as m11 from "./data/cellarlatest.js";
import * as m12 from "./data/cellarplugins.js";
import * as m13 from "./data/cellarupdate.js";
import * as m14 from "./data/charorder.js";
import * as m15 from "./data/chatmenu.js";
import * as m16 from "./data/dbcache.js";
import * as m17 from "./data/dbwrite.js";
import * as m18 from "./data/domlisten.js";
import * as m19 from "./data/duskbridge.js";
import * as m20 from "./data/fabdock.js";
import * as m21 from "./data/fabhub.js";
import * as m22 from "./data/fairplay.js";
import * as m23 from "./data/floatbtn.js";
import * as m24 from "./data/genstate.js";
import * as m25 from "./data/hookbus.js";
import * as m26 from "./data/hostgate.js";
import * as m27 from "./data/hostreads.js";
import * as m28 from "./data/hub.js";
import * as m29 from "./data/imgtagfix.js";
import * as m30 from "./data/interopSnippet.js";
import * as m31 from "./data/interopbridge.js";
import * as m32 from "./data/lorelog.js";
import * as m33 from "./data/lorerules.js";
import * as m34 from "./data/memorybutton.js";
import * as m35 from "./data/memorybuttonkey.js";
import * as m36 from "./data/memorystore.js";
import * as m37 from "./data/menuorder.js";
import * as m38 from "./data/modelhub.js";
import * as m39 from "./data/modeluse.js";
import * as m40 from "./data/modules.js";
import * as m41 from "./data/outlen.js";
import * as m42 from "./data/perf.js";
import * as m43 from "./data/persona.js";
import * as m44 from "./data/personabotdef.js";
import * as m45 from "./data/personabuilder.js";
import * as m46 from "./data/personafit.js";
import * as m47 from "./data/personaroulette.js";
import * as m48 from "./data/plugins.js";
import * as m49 from "./data/pot/copilot-client.js";
import * as m50 from "./data/pot/llm-client.js";
import * as m51 from "./data/pot/local-keys.js";
import * as m52 from "./data/pot/provider-errors.js";
import * as m53 from "./data/pot/vertex-client.js";
import * as m54 from "./data/presets.js";
import * as m55 from "./data/providerhook.js";
import * as m56 from "./data/quietmemory.js";
import * as m57 from "./data/replacerorder.js";
import * as m58 from "./data/risu64link.js";
import * as m59 from "./data/runedoctor.js";
import * as m60 from "./data/safeget.js";
import * as m61 from "./data/service.js";
import * as m62 from "./data/settingsreset.js";
import * as m63 from "./data/sizemeter.js";
import * as m64 from "./data/skillguide.js";
import * as m65 from "./data/skillstore.js";
import * as m66 from "./data/startgate.js";
import * as m67 from "./data/stealth-apply.js";
import * as m68 from "./data/stealth-fold.js";
import * as m69 from "./data/stealth-shell.js";
import * as m70 from "./data/stealth-shellcss.js";
import * as m71 from "./data/stealth.js";
import * as m72 from "./data/storeguard.js";
import * as m73 from "./data/storytime.js";
import * as m74 from "./data/themes.js";
import * as m75 from "./data/turninfo.js";
import * as m76 from "./data/unloadclean.js";
import * as m77 from "./data/usernames.js";
import * as m78 from "./data/webtools.js";
import * as m79 from "./data/wikipdf.js";
import * as m80 from "./data/workshop.js";
import * as m81 from "./data/workshoppatch.js";
import * as m82 from "./dev/aibuild/duskdesign.js";
import * as m83 from "./dev/aibuild/lorerefine.js";
import * as m84 from "./dev/aibuild/preset-format.js";
import * as m85 from "./dev/aibuild/regextest.js";
import * as m86 from "./dev/aibuild/util.js";
import * as m87 from "./engine/addonguide.js";
import * as m88 from "./engine/addons.js";
import * as m89 from "./engine/affhud.js";
import * as m90 from "./engine/affprompts.js";
import * as m91 from "./engine/affwords.js";
import * as m92 from "./engine/airesponse.js";
import * as m93 from "./engine/aistop.js";
import * as m94 from "./engine/assetfix.js";
import * as m95 from "./engine/auxlog.js";
import * as m96 from "./engine/axesdef.js";
import * as m97 from "./engine/axismeta.js";
import * as m98 from "./engine/bodyshape.js";
import * as m99 from "./engine/boxplace.js";
import * as m100 from "./engine/cachedefaults.js";
import * as m101 from "./engine/card/defaulttags.js";
import * as m102 from "./engine/card/grade.js";
import * as m103 from "./engine/card/memories.js";
import * as m104 from "./engine/card/prompt.js";
import * as m105 from "./engine/card/tags.js";
import * as m106 from "./engine/character.js";
import * as m107 from "./engine/chatkey.js";
import * as m108 from "./engine/chattext.js";
import * as m109 from "./engine/cleantext.js";
import * as m110 from "./engine/cocoamigrate.js";
import * as m111 from "./engine/collective.js";
import * as m112 from "./engine/costcalc.js";
import * as m113 from "./engine/customprompt.js";
import * as m114 from "./engine/defaultfollow.js";
import * as m115 from "./engine/devcheck.js";
import * as m116 from "./engine/devfile.js";
import * as m117 from "./engine/discover.js";
import * as m118 from "./engine/embed.js";
import * as m119 from "./engine/export.js";
import * as m120 from "./engine/fairplay.js";
import * as m121 from "./engine/featurefind.js";
import * as m122 from "./engine/firstrun.js";
import * as m123 from "./engine/formats/bytes.js";
import * as m124 from "./engine/formats/card.js";
import * as m125 from "./engine/formats/index.js";
import * as m126 from "./engine/formats/png.js";
import * as m127 from "./engine/formats/risum.js";
import * as m128 from "./engine/formats/zip.js";
import * as m129 from "./engine/gauge.js";
import * as m130 from "./engine/gaugemult.js";
import * as m131 from "./engine/gemtail.js";
import * as m132 from "./engine/gender.js";
import * as m133 from "./engine/greetings.js";
import * as m134 from "./engine/hash.js";
import * as m135 from "./engine/humanitems.js";
import * as m136 from "./engine/image.js";
import * as m137 from "./engine/imghint.js";
import * as m138 from "./engine/imgtagfix.js";
import * as m139 from "./engine/impact.js";
import * as m140 from "./engine/index.js";
import * as m141 from "./engine/issuehelp.js";
import * as m142 from "./engine/jsonparse.js";
import * as m143 from "./engine/keepalive.js";
import * as m144 from "./engine/loredusk.js";
import * as m145 from "./engine/lorelist.js";
import * as m146 from "./engine/lorelog.js";
import * as m147 from "./engine/lorelua.js";
import * as m148 from "./engine/lorerules.js";
import * as m149 from "./engine/lover.js";
import * as m150 from "./engine/match.js";
import * as m151 from "./engine/memoryemo.js";
import * as m152 from "./engine/memorygrade.js";
import * as m153 from "./engine/memoryhuman.js";
import * as m154 from "./engine/memoryinject.js";
import * as m155 from "./engine/memoryinner.js";
import * as m156 from "./engine/memorykeys.js";
import * as m157 from "./engine/memorylines.js";
import * as m158 from "./engine/memoryplus.js";
import * as m159 from "./engine/memoryprompt.js";
import * as m160 from "./engine/memoryreconcile.js";
import * as m161 from "./engine/memoryswitch.js";
import * as m162 from "./engine/memorytrust.js";
import * as m163 from "./engine/memoryusage.js";
import * as m164 from "./engine/memoryuser.js";
import * as m165 from "./engine/memsrc.js";
import * as m166 from "./engine/menuorder.js";
import * as m167 from "./engine/merge.js";
import * as m168 from "./engine/merge3.js";
import * as m169 from "./engine/modelcfg.js";
import * as m170 from "./engine/module.js";
import * as m171 from "./engine/namekr.js";
import * as m172 from "./engine/openitems.js";
import * as m173 from "./engine/outlen.js";
import * as m174 from "./engine/patch.js";
import * as m175 from "./engine/perfstat.js";
import * as m176 from "./engine/personafit.js";
import * as m177 from "./engine/pot/cycle-tracking.js";
import * as m178 from "./engine/pot/model-options.js";
import * as m179 from "./engine/pot/pdf-reference.js";
import * as m180 from "./engine/pot/token-usage.js";
import * as m181 from "./engine/promptimport.js";
import * as m182 from "./engine/provider/catalog.js";
import * as m183 from "./engine/provider/cost.js";
import * as m184 from "./engine/provider/gemplan.js";
import * as m185 from "./engine/refusal.js";
import * as m186 from "./engine/regexview.js";
import * as m187 from "./engine/regress.js";
import * as m188 from "./engine/relmap.js";
import * as m189 from "./engine/romance.js";
import * as m190 from "./engine/romancecue.js";
import * as m191 from "./engine/romancerec.js";
import * as m192 from "./engine/romancescope.js";
import * as m193 from "./engine/romancestyle.js";
import * as m194 from "./engine/rpack.js";
import * as m195 from "./engine/runai.js";
import * as m196 from "./engine/runedoctor.js";
import * as m197 from "./engine/safety.js";
import * as m198 from "./engine/settingsutil.js";
import * as m199 from "./engine/sizemeter.js";
import * as m200 from "./engine/skillcfg.js";
import * as m201 from "./engine/skillchat.js";
import * as m202 from "./engine/skillhook.js";
import * as m203 from "./engine/skills.js";
import * as m204 from "./engine/store.js";
import * as m205 from "./engine/storeguard.js";
import * as m206 from "./engine/storydate.js";
import * as m207 from "./engine/storytime.js";
import * as m208 from "./engine/textmerge.js";
import * as m209 from "./engine/tideplan.js";
import * as m210 from "./engine/tidestore.js";
import * as m211 from "./engine/ties.js";
import * as m212 from "./engine/tokens.js";
import * as m213 from "./engine/trackpreset.js";
import * as m214 from "./engine/turndone.js";
import * as m215 from "./engine/turninfo.js";
import * as m216 from "./engine/upload.js";
import * as m217 from "./engine/util.js";
import * as m218 from "./engine/vars.js";
import * as m219 from "./engine/webhook.js";
import * as m220 from "./engine/websearch.js";
import * as m221 from "./engine/workshop.js";
import * as m222 from "./engine/zipwrite.js";
import * as m223 from "./tide/characterMerge/characters.ts";
import * as m224 from "./tide/characterMerge/collide.ts";
import * as m225 from "./tide/characterMerge/composite.ts";
import * as m226 from "./tide/characterMerge/floatingUI.ts";
import * as m227 from "./tide/characterMerge/imageSystem.ts";
import * as m228 from "./tide/characterMerge/importPlan.ts";
import * as m229 from "./tide/characterMerge/license.ts";
import * as m230 from "./tide/characterMerge/luaBundle.ts";
import * as m231 from "./tide/characterMerge/mediaLabels.ts";
import * as m232 from "./tide/characterMerge/moduleSource.ts";
import * as m233 from "./tide/characterMerge/names.ts";
import * as m234 from "./tide/characterMerge/partialUpdate.ts";
import * as m235 from "./tide/characterMerge/parts.ts";
import * as m236 from "./tide/characterMerge/plan.ts";
import * as m237 from "./tide/characterMerge/provenance.ts";
import * as m238 from "./tide/characterMerge/rewrite.ts";
import * as m239 from "./tide/characterMerge/roles.ts";
import * as m240 from "./tide/characterMerge/selfCheck.ts";
import * as m241 from "./tide/characterMerge/sourceImages.ts";
import * as m242 from "./tide/characterMerge/wordDiff.ts";
import * as m243 from "./tide/characterUpdate.ts";
import * as m244 from "./tide/characterUpdateGreetings.ts";
import * as m245 from "./tide/characterUpdateMerge.ts";
import * as m246 from "./tide/characterUpdateOnboarding.ts";
import * as m247 from "./tide/characterUpdateTargets.ts";
import * as m248 from "./tide/plugin/detach.ts";
import * as m249 from "./tide/plugin/merge.ts";
import * as m250 from "./ui/aifix.js";
import * as m251 from "./ui/aistopbtn.js";
import * as m252 from "./ui/app.js";
import * as m253 from "./ui/assets.js";
import * as m254 from "./ui/cbs.js";
import * as m255 from "./ui/chromecss.js";
import * as m256 from "./ui/codeedit.js";
import * as m257 from "./ui/color.js";
import * as m258 from "./ui/crail.js";
import * as m259 from "./ui/crailcss.js";
import * as m260 from "./ui/dicedetail.js";
import * as m261 from "./ui/discovercard.js";
import * as m262 from "./ui/dom.js";
import * as m263 from "./ui/entrypicker.js";
import * as m264 from "./ui/ext.js";
import * as m265 from "./ui/fileaccept.js";
import * as m266 from "./ui/fpsmeter.js";
import * as m267 from "./ui/glasscss.js";
import * as m268 from "./ui/glassthemes.js";
import * as m269 from "./ui/homedata.js";
import * as m270 from "./ui/homegrid.js";
import * as m271 from "./ui/homegrid2.js";
import * as m272 from "./ui/hostupdate.js";
import * as m273 from "./ui/icons.js";
import * as m274 from "./ui/kit.js";
import * as m275 from "./ui/legacy.js";
import * as m276 from "./ui/lookparts.js";
import * as m277 from "./ui/mascot-data.js";
import * as m278 from "./ui/mascot.js";
import * as m279 from "./ui/memstate.js";
import * as m280 from "./ui/multiselect.js";
import * as m281 from "./ui/navcss.js";
import * as m282 from "./ui/onboarding.js";
import * as m283 from "./ui/placer.js";
import * as m284 from "./ui/prefs.js";
import * as m285 from "./ui/probpick.js";
import * as m286 from "./ui/quickdata.js";
import * as m287 from "./ui/quickset.js";
import * as m288 from "./ui/screens/about.js";
import * as m289 from "./ui/screens/addonmaker.js";
import * as m290 from "./ui/screens/addonsui.js";
import * as m291 from "./ui/screens/aibot.js";
import * as m292 from "./ui/screens/aibotsteps.js";
import * as m293 from "./ui/screens/assetdupes.js";
import * as m294 from "./ui/screens/assetfix.js";
import * as m295 from "./ui/screens/assetmgr.js";
import * as m296 from "./ui/screens/bugreport.js";
import * as m297 from "./ui/screens/cacheconsent.js";
import * as m298 from "./ui/screens/characters.js";
import * as m299 from "./ui/screens/chareditor.js";
import * as m300 from "./ui/screens/cocoa.js";
import * as m301 from "./ui/screens/dev.js";
import * as m302 from "./ui/screens/devaff.js";
import * as m303 from "./ui/screens/devtools.js";
import * as m304 from "./ui/screens/editor.js";
import * as m305 from "./ui/screens/featurefind.js";
import * as m306 from "./ui/screens/greetings.js";
import * as m307 from "./ui/screens/history.js";
import * as m308 from "./ui/screens/home.js";
import * as m309 from "./ui/screens/homegridcss.js";
import * as m310 from "./ui/screens/homegridui.js";
import * as m311 from "./ui/screens/homestate.js";
import * as m312 from "./ui/screens/infocard.js";
import * as m313 from "./ui/screens/intro.js";
import * as m314 from "./ui/screens/lorebulk.js";
import * as m315 from "./ui/screens/loredusk.js";
import * as m316 from "./ui/screens/lorelog.js";
import * as m317 from "./ui/screens/managehubcss.js";
import * as m318 from "./ui/screens/memhubcss.js";
import * as m319 from "./ui/screens/memory/cachedata.js";
import * as m320 from "./ui/screens/memory/chatload.js";
import * as m321 from "./ui/screens/memory/common.js";
import * as m322 from "./ui/screens/memory/hypamodal.js";
import * as m323 from "./ui/screens/memory/setup.js";
import * as m324 from "./ui/screens/memory/skillchat.js";
import * as m325 from "./ui/screens/memory/skills.js";
import * as m326 from "./ui/screens/memory/username.js";
import * as m327 from "./ui/screens/memthemecss.js";
import * as m328 from "./ui/screens/menuorder.js";
import * as m329 from "./ui/screens/modlinks.js";
import * as m330 from "./ui/screens/modules.js";
import * as m331 from "./ui/screens/newbot.js";
import * as m332 from "./ui/screens/patchui.js";
import * as m333 from "./ui/screens/personafit.js";
import * as m334 from "./ui/screens/placeholder.js";
import * as m335 from "./ui/screens/presets.js";
import * as m336 from "./ui/screens/promptstab.js";
import * as m337 from "./ui/screens/provider/css.js";
import * as m338 from "./ui/screens/provider/glance.js";
import * as m339 from "./ui/screens/provider/ui.js";
import * as m340 from "./ui/screens/renewcss.js";
import * as m341 from "./ui/screens/reportbell.js";
import * as m342 from "./ui/screens/roulettepop.js";
import * as m343 from "./ui/screens/runedoctor.js";
import * as m344 from "./ui/screens/sectionhome.js";
import * as m345 from "./ui/screens/settings.js";
import * as m346 from "./ui/screens/settingstab.js";
import * as m347 from "./ui/screens/sizemeter.js";
import * as m348 from "./ui/screens/sizemeter/css.js";
import * as m349 from "./ui/screens/tools.js";
import * as m350 from "./ui/screens/updsettings.js";
import * as m351 from "./ui/screens/workhome.js";
import * as m352 from "./ui/screens/workhubcss.js";
import * as m353 from "./ui/screens/workshoplink.js";
import * as m354 from "./ui/screentours.js";
import * as m355 from "./ui/scrollguard.js";
import * as m356 from "./ui/shotpack.js";
import * as m357 from "./ui/sortable.js";
import * as m358 from "./ui/staleguard.js";
import * as m359 from "./ui/styles.js";
import * as m360 from "./ui/tabs.js";
import * as m361 from "./ui/theme.js";
import * as m362 from "./ui/themekit.js";
import * as m363 from "./ui/toast.js";
import * as m364 from "./ui/tooltip.js";
import * as m365 from "./ui/tour.js";
import * as m366 from "./ui/undo.js";
import * as m367 from "./ui/watch.js";
import * as m368 from "./ui/whatsnew.js";
import * as m369 from "./ui2/screens/memhub/when.js";
import * as m370 from "./ui2/screens/relstars/demo.js";
import * as m371 from "./ui2/settings/actions.js";
import * as m372 from "./ui2/settings/ctxdefs.js";
import * as m373 from "./ui2/settings/defs.js";
import * as m374 from "./vendor/fflate-full.js";
import * as m375 from "./vendor/fflate.js";
import * as m376 from "./vendor/msgpackr.js";
import * as m377 from "./vendor/noble.js";
import * as m378 from "./vendor/re2js.js";
export const LIB = {
  "src/data/addcharacter.js": m0,
  "src/data/addons.js": m1,
  "src/data/addonscope.js": m2,
  "src/data/addonsdk.js": m3,
  "src/data/apiread.js": m4,
  "src/data/assetfix.js": m5,
  "src/data/assetfolders.js": m6,
  "src/data/boxplace.js": m7,
  "src/data/cachepopup.js": m8,
  "src/data/cellar.js": m9,
  "src/data/cellarbackup.js": m10,
  "src/data/cellarlatest.js": m11,
  "src/data/cellarplugins.js": m12,
  "src/data/cellarupdate.js": m13,
  "src/data/charorder.js": m14,
  "src/data/chatmenu.js": m15,
  "src/data/dbcache.js": m16,
  "src/data/dbwrite.js": m17,
  "src/data/domlisten.js": m18,
  "src/data/duskbridge.js": m19,
  "src/data/fabdock.js": m20,
  "src/data/fabhub.js": m21,
  "src/data/fairplay.js": m22,
  "src/data/floatbtn.js": m23,
  "src/data/genstate.js": m24,
  "src/data/hookbus.js": m25,
  "src/data/hostgate.js": m26,
  "src/data/hostreads.js": m27,
  "src/data/hub.js": m28,
  "src/data/imgtagfix.js": m29,
  "src/data/interopSnippet.js": m30,
  "src/data/interopbridge.js": m31,
  "src/data/lorelog.js": m32,
  "src/data/lorerules.js": m33,
  "src/data/memorybutton.js": m34,
  "src/data/memorybuttonkey.js": m35,
  "src/data/memorystore.js": m36,
  "src/data/menuorder.js": m37,
  "src/data/modelhub.js": m38,
  "src/data/modeluse.js": m39,
  "src/data/modules.js": m40,
  "src/data/outlen.js": m41,
  "src/data/perf.js": m42,
  "src/data/persona.js": m43,
  "src/data/personabotdef.js": m44,
  "src/data/personabuilder.js": m45,
  "src/data/personafit.js": m46,
  "src/data/personaroulette.js": m47,
  "src/data/plugins.js": m48,
  "src/data/pot/copilot-client.js": m49,
  "src/data/pot/llm-client.js": m50,
  "src/data/pot/local-keys.js": m51,
  "src/data/pot/provider-errors.js": m52,
  "src/data/pot/vertex-client.js": m53,
  "src/data/presets.js": m54,
  "src/data/providerhook.js": m55,
  "src/data/quietmemory.js": m56,
  "src/data/replacerorder.js": m57,
  "src/data/risu64link.js": m58,
  "src/data/runedoctor.js": m59,
  "src/data/safeget.js": m60,
  "src/data/service.js": m61,
  "src/data/settingsreset.js": m62,
  "src/data/sizemeter.js": m63,
  "src/data/skillguide.js": m64,
  "src/data/skillstore.js": m65,
  "src/data/startgate.js": m66,
  "src/data/stealth-apply.js": m67,
  "src/data/stealth-fold.js": m68,
  "src/data/stealth-shell.js": m69,
  "src/data/stealth-shellcss.js": m70,
  "src/data/stealth.js": m71,
  "src/data/storeguard.js": m72,
  "src/data/storytime.js": m73,
  "src/data/themes.js": m74,
  "src/data/turninfo.js": m75,
  "src/data/unloadclean.js": m76,
  "src/data/usernames.js": m77,
  "src/data/webtools.js": m78,
  "src/data/wikipdf.js": m79,
  "src/data/workshop.js": m80,
  "src/data/workshoppatch.js": m81,
  "src/dev/aibuild/duskdesign.js": m82,
  "src/dev/aibuild/lorerefine.js": m83,
  "src/dev/aibuild/preset-format.js": m84,
  "src/dev/aibuild/regextest.js": m85,
  "src/dev/aibuild/util.js": m86,
  "src/engine/addonguide.js": m87,
  "src/engine/addons.js": m88,
  "src/engine/affhud.js": m89,
  "src/engine/affprompts.js": m90,
  "src/engine/affwords.js": m91,
  "src/engine/airesponse.js": m92,
  "src/engine/aistop.js": m93,
  "src/engine/assetfix.js": m94,
  "src/engine/auxlog.js": m95,
  "src/engine/axesdef.js": m96,
  "src/engine/axismeta.js": m97,
  "src/engine/bodyshape.js": m98,
  "src/engine/boxplace.js": m99,
  "src/engine/cachedefaults.js": m100,
  "src/engine/card/defaulttags.js": m101,
  "src/engine/card/grade.js": m102,
  "src/engine/card/memories.js": m103,
  "src/engine/card/prompt.js": m104,
  "src/engine/card/tags.js": m105,
  "src/engine/character.js": m106,
  "src/engine/chatkey.js": m107,
  "src/engine/chattext.js": m108,
  "src/engine/cleantext.js": m109,
  "src/engine/cocoamigrate.js": m110,
  "src/engine/collective.js": m111,
  "src/engine/costcalc.js": m112,
  "src/engine/customprompt.js": m113,
  "src/engine/defaultfollow.js": m114,
  "src/engine/devcheck.js": m115,
  "src/engine/devfile.js": m116,
  "src/engine/discover.js": m117,
  "src/engine/embed.js": m118,
  "src/engine/export.js": m119,
  "src/engine/fairplay.js": m120,
  "src/engine/featurefind.js": m121,
  "src/engine/firstrun.js": m122,
  "src/engine/formats/bytes.js": m123,
  "src/engine/formats/card.js": m124,
  "src/engine/formats/index.js": m125,
  "src/engine/formats/png.js": m126,
  "src/engine/formats/risum.js": m127,
  "src/engine/formats/zip.js": m128,
  "src/engine/gauge.js": m129,
  "src/engine/gaugemult.js": m130,
  "src/engine/gemtail.js": m131,
  "src/engine/gender.js": m132,
  "src/engine/greetings.js": m133,
  "src/engine/hash.js": m134,
  "src/engine/humanitems.js": m135,
  "src/engine/image.js": m136,
  "src/engine/imghint.js": m137,
  "src/engine/imgtagfix.js": m138,
  "src/engine/impact.js": m139,
  "src/engine/index.js": m140,
  "src/engine/issuehelp.js": m141,
  "src/engine/jsonparse.js": m142,
  "src/engine/keepalive.js": m143,
  "src/engine/loredusk.js": m144,
  "src/engine/lorelist.js": m145,
  "src/engine/lorelog.js": m146,
  "src/engine/lorelua.js": m147,
  "src/engine/lorerules.js": m148,
  "src/engine/lover.js": m149,
  "src/engine/match.js": m150,
  "src/engine/memoryemo.js": m151,
  "src/engine/memorygrade.js": m152,
  "src/engine/memoryhuman.js": m153,
  "src/engine/memoryinject.js": m154,
  "src/engine/memoryinner.js": m155,
  "src/engine/memorykeys.js": m156,
  "src/engine/memorylines.js": m157,
  "src/engine/memoryplus.js": m158,
  "src/engine/memoryprompt.js": m159,
  "src/engine/memoryreconcile.js": m160,
  "src/engine/memoryswitch.js": m161,
  "src/engine/memorytrust.js": m162,
  "src/engine/memoryusage.js": m163,
  "src/engine/memoryuser.js": m164,
  "src/engine/memsrc.js": m165,
  "src/engine/menuorder.js": m166,
  "src/engine/merge.js": m167,
  "src/engine/merge3.js": m168,
  "src/engine/modelcfg.js": m169,
  "src/engine/module.js": m170,
  "src/engine/namekr.js": m171,
  "src/engine/openitems.js": m172,
  "src/engine/outlen.js": m173,
  "src/engine/patch.js": m174,
  "src/engine/perfstat.js": m175,
  "src/engine/personafit.js": m176,
  "src/engine/pot/cycle-tracking.js": m177,
  "src/engine/pot/model-options.js": m178,
  "src/engine/pot/pdf-reference.js": m179,
  "src/engine/pot/token-usage.js": m180,
  "src/engine/promptimport.js": m181,
  "src/engine/provider/catalog.js": m182,
  "src/engine/provider/cost.js": m183,
  "src/engine/provider/gemplan.js": m184,
  "src/engine/refusal.js": m185,
  "src/engine/regexview.js": m186,
  "src/engine/regress.js": m187,
  "src/engine/relmap.js": m188,
  "src/engine/romance.js": m189,
  "src/engine/romancecue.js": m190,
  "src/engine/romancerec.js": m191,
  "src/engine/romancescope.js": m192,
  "src/engine/romancestyle.js": m193,
  "src/engine/rpack.js": m194,
  "src/engine/runai.js": m195,
  "src/engine/runedoctor.js": m196,
  "src/engine/safety.js": m197,
  "src/engine/settingsutil.js": m198,
  "src/engine/sizemeter.js": m199,
  "src/engine/skillcfg.js": m200,
  "src/engine/skillchat.js": m201,
  "src/engine/skillhook.js": m202,
  "src/engine/skills.js": m203,
  "src/engine/store.js": m204,
  "src/engine/storeguard.js": m205,
  "src/engine/storydate.js": m206,
  "src/engine/storytime.js": m207,
  "src/engine/textmerge.js": m208,
  "src/engine/tideplan.js": m209,
  "src/engine/tidestore.js": m210,
  "src/engine/ties.js": m211,
  "src/engine/tokens.js": m212,
  "src/engine/trackpreset.js": m213,
  "src/engine/turndone.js": m214,
  "src/engine/turninfo.js": m215,
  "src/engine/upload.js": m216,
  "src/engine/util.js": m217,
  "src/engine/vars.js": m218,
  "src/engine/webhook.js": m219,
  "src/engine/websearch.js": m220,
  "src/engine/workshop.js": m221,
  "src/engine/zipwrite.js": m222,
  "src/tide/characterMerge/characters.ts": m223,
  "src/tide/characterMerge/collide.ts": m224,
  "src/tide/characterMerge/composite.ts": m225,
  "src/tide/characterMerge/floatingUI.ts": m226,
  "src/tide/characterMerge/imageSystem.ts": m227,
  "src/tide/characterMerge/importPlan.ts": m228,
  "src/tide/characterMerge/license.ts": m229,
  "src/tide/characterMerge/luaBundle.ts": m230,
  "src/tide/characterMerge/mediaLabels.ts": m231,
  "src/tide/characterMerge/moduleSource.ts": m232,
  "src/tide/characterMerge/names.ts": m233,
  "src/tide/characterMerge/partialUpdate.ts": m234,
  "src/tide/characterMerge/parts.ts": m235,
  "src/tide/characterMerge/plan.ts": m236,
  "src/tide/characterMerge/provenance.ts": m237,
  "src/tide/characterMerge/rewrite.ts": m238,
  "src/tide/characterMerge/roles.ts": m239,
  "src/tide/characterMerge/selfCheck.ts": m240,
  "src/tide/characterMerge/sourceImages.ts": m241,
  "src/tide/characterMerge/wordDiff.ts": m242,
  "src/tide/characterUpdate.ts": m243,
  "src/tide/characterUpdateGreetings.ts": m244,
  "src/tide/characterUpdateMerge.ts": m245,
  "src/tide/characterUpdateOnboarding.ts": m246,
  "src/tide/characterUpdateTargets.ts": m247,
  "src/tide/plugin/detach.ts": m248,
  "src/tide/plugin/merge.ts": m249,
  "src/ui/aifix.js": m250,
  "src/ui/aistopbtn.js": m251,
  "src/ui/app.js": m252,
  "src/ui/assets.js": m253,
  "src/ui/cbs.js": m254,
  "src/ui/chromecss.js": m255,
  "src/ui/codeedit.js": m256,
  "src/ui/color.js": m257,
  "src/ui/crail.js": m258,
  "src/ui/crailcss.js": m259,
  "src/ui/dicedetail.js": m260,
  "src/ui/discovercard.js": m261,
  "src/ui/dom.js": m262,
  "src/ui/entrypicker.js": m263,
  "src/ui/ext.js": m264,
  "src/ui/fileaccept.js": m265,
  "src/ui/fpsmeter.js": m266,
  "src/ui/glasscss.js": m267,
  "src/ui/glassthemes.js": m268,
  "src/ui/homedata.js": m269,
  "src/ui/homegrid.js": m270,
  "src/ui/homegrid2.js": m271,
  "src/ui/hostupdate.js": m272,
  "src/ui/icons.js": m273,
  "src/ui/kit.js": m274,
  "src/ui/legacy.js": m275,
  "src/ui/lookparts.js": m276,
  "src/ui/mascot-data.js": m277,
  "src/ui/mascot.js": m278,
  "src/ui/memstate.js": m279,
  "src/ui/multiselect.js": m280,
  "src/ui/navcss.js": m281,
  "src/ui/onboarding.js": m282,
  "src/ui/placer.js": m283,
  "src/ui/prefs.js": m284,
  "src/ui/probpick.js": m285,
  "src/ui/quickdata.js": m286,
  "src/ui/quickset.js": m287,
  "src/ui/screens/about.js": m288,
  "src/ui/screens/addonmaker.js": m289,
  "src/ui/screens/addonsui.js": m290,
  "src/ui/screens/aibot.js": m291,
  "src/ui/screens/aibotsteps.js": m292,
  "src/ui/screens/assetdupes.js": m293,
  "src/ui/screens/assetfix.js": m294,
  "src/ui/screens/assetmgr.js": m295,
  "src/ui/screens/bugreport.js": m296,
  "src/ui/screens/cacheconsent.js": m297,
  "src/ui/screens/characters.js": m298,
  "src/ui/screens/chareditor.js": m299,
  "src/ui/screens/cocoa.js": m300,
  "src/ui/screens/dev.js": m301,
  "src/ui/screens/devaff.js": m302,
  "src/ui/screens/devtools.js": m303,
  "src/ui/screens/editor.js": m304,
  "src/ui/screens/featurefind.js": m305,
  "src/ui/screens/greetings.js": m306,
  "src/ui/screens/history.js": m307,
  "src/ui/screens/home.js": m308,
  "src/ui/screens/homegridcss.js": m309,
  "src/ui/screens/homegridui.js": m310,
  "src/ui/screens/homestate.js": m311,
  "src/ui/screens/infocard.js": m312,
  "src/ui/screens/intro.js": m313,
  "src/ui/screens/lorebulk.js": m314,
  "src/ui/screens/loredusk.js": m315,
  "src/ui/screens/lorelog.js": m316,
  "src/ui/screens/managehubcss.js": m317,
  "src/ui/screens/memhubcss.js": m318,
  "src/ui/screens/memory/cachedata.js": m319,
  "src/ui/screens/memory/chatload.js": m320,
  "src/ui/screens/memory/common.js": m321,
  "src/ui/screens/memory/hypamodal.js": m322,
  "src/ui/screens/memory/setup.js": m323,
  "src/ui/screens/memory/skillchat.js": m324,
  "src/ui/screens/memory/skills.js": m325,
  "src/ui/screens/memory/username.js": m326,
  "src/ui/screens/memthemecss.js": m327,
  "src/ui/screens/menuorder.js": m328,
  "src/ui/screens/modlinks.js": m329,
  "src/ui/screens/modules.js": m330,
  "src/ui/screens/newbot.js": m331,
  "src/ui/screens/patchui.js": m332,
  "src/ui/screens/personafit.js": m333,
  "src/ui/screens/placeholder.js": m334,
  "src/ui/screens/presets.js": m335,
  "src/ui/screens/promptstab.js": m336,
  "src/ui/screens/provider/css.js": m337,
  "src/ui/screens/provider/glance.js": m338,
  "src/ui/screens/provider/ui.js": m339,
  "src/ui/screens/renewcss.js": m340,
  "src/ui/screens/reportbell.js": m341,
  "src/ui/screens/roulettepop.js": m342,
  "src/ui/screens/runedoctor.js": m343,
  "src/ui/screens/sectionhome.js": m344,
  "src/ui/screens/settings.js": m345,
  "src/ui/screens/settingstab.js": m346,
  "src/ui/screens/sizemeter.js": m347,
  "src/ui/screens/sizemeter/css.js": m348,
  "src/ui/screens/tools.js": m349,
  "src/ui/screens/updsettings.js": m350,
  "src/ui/screens/workhome.js": m351,
  "src/ui/screens/workhubcss.js": m352,
  "src/ui/screens/workshoplink.js": m353,
  "src/ui/screentours.js": m354,
  "src/ui/scrollguard.js": m355,
  "src/ui/shotpack.js": m356,
  "src/ui/sortable.js": m357,
  "src/ui/staleguard.js": m358,
  "src/ui/styles.js": m359,
  "src/ui/tabs.js": m360,
  "src/ui/theme.js": m361,
  "src/ui/themekit.js": m362,
  "src/ui/toast.js": m363,
  "src/ui/tooltip.js": m364,
  "src/ui/tour.js": m365,
  "src/ui/undo.js": m366,
  "src/ui/watch.js": m367,
  "src/ui/whatsnew.js": m368,
  "src/ui2/screens/memhub/when.js": m369,
  "src/ui2/screens/relstars/demo.js": m370,
  "src/ui2/settings/actions.js": m371,
  "src/ui2/settings/ctxdefs.js": m372,
  "src/ui2/settings/defs.js": m373,
  "src/vendor/fflate-full.js": m374,
  "src/vendor/fflate.js": m375,
  "src/vendor/msgpackr.js": m376,
  "src/vendor/noble.js": m377,
  "src/vendor/re2js.js": m378
};
