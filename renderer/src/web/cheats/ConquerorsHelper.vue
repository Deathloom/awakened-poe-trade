<template>
  <!-- Deathloom fork (13 Dec 2026): PoE2 Conquerors of Wraeclast helper. Eight views (Guides and the Advisor added 17 Dec 2026) over
       the game's own Conquerors tables (public/data/poe2/conquerors.json). Numbers whose
       meaning we inferred, or couldn't tie to anything, say so next to them. -->
  <div class="flex flex-col min-h-0 h-full">
    <div class="flex flex-wrap items-center gap-1 pb-1 shrink-0">
      <button v-for="v of VIEWS" :key="v.id" class="ui-tab" :class="{ 'ui-tab-on': view === v.id }" @click="setView(v.id)">{{ v.label }}</button>
      <span v-if="data" class="ml-auto text-xs text-gray-500" :title="`Read from the game's data tables, patch ${data.patch}. Power, life, damage and gold costs were checked by hand against poe2db for a sample of troops.`">game data {{ data.patch }}</span>
    </div>

    <div v-if="stale.length" class="pb-1 text-yellow-500 shrink-0" :title="`Our game data is from patch ${data?.patch}; GGG's 1.0.0c patch notes (16 Dec) say otherwise. Orbhoarder picks up newer data on its own once it is out.`"><i class="fas fa-exclamation-triangle mr-1" />Since patch 1.0.0c: {{ stale.join('; ') }}.</div>
    <!-- idea 4: what the last game patch changed in troop and building numbers -->
    <div v-if="changes" class="pb-1 shrink-0 text-xs">
      <button class="ui-btn ui-btn-quiet" :aria-expanded="changesOpen" @click="changesOpen = !changesOpen">
        <i class="fas mr-1" :class="changesOpen ? 'fa-chevron-down' : 'fa-chevron-right'" />Changed in patch {{ changes.to }}: {{ changes.total }} {{ changes.total === 1 ? 'change' : 'changes' }}</button>
      <ul v-if="changesOpen" class="pl-5 mt-0.5 text-gray-300 list-disc">
        <li v-for="(c, i) of changes.list" :key="i">{{ changeLine(c) }}</li>
        <li v-if="changes.total > changes.list.length" class="text-gray-500">and {{ changes.total - changes.list.length }} more</li>
        <li class="text-gray-500 list-none -ml-4 mt-0.5">Compared with patch {{ changes.from }}. The Advisor already uses the new numbers.</li>
      </ul>
    </div>
    <!-- 7 guides (17 Dec 2026): our notes from public guides, each with its sources -->
    <div v-if="view === 'guides'" class="flex-1 min-h-0 overflow-y-auto space-y-2">
        <div class="text-gray-300">Short notes from this league's guides and patch notes, in our words, with links to the sources. Checked {{ GUIDES_UPDATED }} (patch {{ GUIDES_PATCH }}).</div>
        <div class="flex flex-wrap gap-1">
          <button v-for="g of GUIDES" :key="g.id" class="ui-btn" :class="{ 'ui-btn-on': guideOpen === g.id }" :aria-pressed="guideOpen === g.id" @click="guideOpen = guideOpen === g.id ? '' : g.id">{{ g.title }}</button>
        </div>
        <div v-for="g of shownGuides" :key="g.id">
          <div class="text-gray-200 font-semibold">{{ g.title }}</div>
          <ul class="space-y-1">
            <li v-for="(p, k) of g.points" :key="k" class="text-gray-300">
              <GlossaryText :text="p.text" />
              <span class="text-xs whitespace-nowrap" :class="p.sure === 'unsure' ? 'text-yellow-500' : 'text-gray-500'" :title="SURE_LABEL[p.sure].help">({{ SURE_LABEL[p.sure].label }}</span><span class="text-xs text-gray-500">:
                <a v-for="(u, i) of p.sources" :key="u" href="#" class="hover:underline" :title="u" @click.prevent="openUrl(u)">{{ guideHost(u) }}{{ i < p.sources.length - 1 ? ', ' : '' }}</a>)</span>
            </li>
          </ul>
        </div>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Guides change fast in a new league; a point marked "not sure" is an early report. Links open the guide in your browser.</div>
    </div>

    <div v-else-if="failed" class="text-gray-400">The Conquerors data file didn't load. Restart Orbhoarder; if it stays, the file in this version is damaged.</div>
    <div v-else-if="!data" class="text-gray-500">Loading the Conquerors data…</div>

    <div v-else class="flex-1 min-h-0 overflow-y-auto space-y-2">
      <!-- 0 advisor (17 Dec 2026, Gerhard: "an advisor of what is the best factions and strats"):
           pick a goal, get the faction order, the army, the build order and what to farm -->
      <template v-if="view === 'advisor'">
        <div class="flex flex-wrap items-center gap-1">
          <span class="text-gray-300 mr-1">My goal</span>
          <button v-for="g of GOALS" :key="g.id" class="ui-tab" :class="{ 'ui-tab-on': goal === g.id }" :title="g.help" @click="setGoal(g.id)">{{ g.label }}</button>
          <button class="ui-btn ml-auto" title="Shows a short version of this (faction, army, next buildings, what to do) over the game, where it stays click-through" @click="showCard"><i class="fas fa-chess-rook" />Show over the game</button>
        </div>
        <div class="text-gray-500">Card over the game, for when you open your stronghold: {{ cardKey ? `press ${cardKey}` : 'set its key in Settings → Hotkeys' }}. The game logs nothing when the stronghold opens, so the key shows it. Press it again for the second page (what to do, your battles), a third time to hide it.</div>
        <div v-for="(f, k) of factionAdvice" :key="f.faction" class="border-t border-gray-700 pt-1">
          <div class="flex items-baseline gap-2">
            <span class="font-semibold" :class="k === 0 ? 'text-green-300' : 'text-gray-200'">{{ k + 1 }}. {{ f.faction }}</span>
            <span v-if="k === 0" class="text-gray-400">best pick for {{ goalLabel }}</span>
            <button v-if="f.factionIndex != null && f.build.steps.length" class="ui-btn ml-auto shrink-0" :class="{ 'ui-btn-primary': k === 0 }" title="Puts this build order into the Castle planner, where you can tick buildings off as you build them" @click="usePlan(f)"><i class="fas fa-clipboard-list" />Use this build order</button>
          </div>
          <div class="text-gray-300"><GlossaryText :text="f.why" /> <span class="text-xs whitespace-nowrap" :class="f.sure === 'unsure' ? 'text-yellow-500' : 'text-gray-500'" :title="SURE_LABEL[f.sure].help">({{ SURE_LABEL[f.sure].label }}</span><span class="text-xs text-gray-500">:
            <a v-for="(u, i) of f.sources" :key="u" href="#" class="hover:underline" :title="u" @click.prevent="openUrl(u)">{{ guideHost(u) }}{{ i < f.sources.length - 1 ? ', ' : '' }}</a>)</span></div>
          <div v-if="f.factionIndex != null && ownPace.get(f.factionIndex)" class="text-blue-300" :title="PACE_HELP">Your own battles: {{ ownPace.get(f.factionIndex) }}</div>
          <button v-if="k !== 0" class="ui-btn mt-1" :class="{ 'ui-btn-on': advOpen === f.faction }" :aria-expanded="advOpen === f.faction" @click="advOpen = advOpen === f.faction ? '' : f.faction"><i class="fas" :class="advOpen === f.faction ? 'fa-chevron-up' : 'fa-chevron-down'" />{{ advOpen === f.faction ? 'Hide army and build order' : 'Show army and build order' }}</button>
          <template v-if="k === 0 || advOpen === f.faction">
            <div class="text-gray-400 mt-1">Army to build <span class="text-xs text-gray-500" :title="ARMY_HELP">(game data {{ data.patch }})</span></div>
            <ul class="pl-3">
              <li v-for="s of f.army" :key="s.troop.name" class="text-gray-300"><span class="text-gray-500">{{ ROLE_LABEL[s.role] }}:</span> {{ s.troop.name }} <span class="text-gray-500">(power {{ s.troop.power }}) {{ s.why }}</span></li>
            </ul>
            <div class="text-gray-400 mt-1">Build order <span class="text-xs text-gray-500">(game data: cheapest first, each building after the one it needs; {{ num(f.build.total) }} Supplies in all)</span></div>
            <div class="text-gray-300 pl-3">{{ f.build.steps.map(s => buildingLine(s.building)).join(' → ') }}</div>
            <div v-if="f.missing.length" class="text-gray-500 pl-3">No building in the data recruits {{ f.missing.join(', ') }}: you get them another way (upgrade or Atlas outpost).</div>
          </template>
        </div>
        <div class="text-gray-500">{{ RANKING_CAVEAT.text }} <a v-for="(u, i) of RANKING_CAVEAT.sources" :key="u" href="#" class="hover:underline" :title="u" @click.prevent="openUrl(u)">{{ guideHost(u) }}{{ i < RANKING_CAVEAT.sources.length - 1 ? ', ' : '' }}</a></div>
        <div class="text-gray-200 font-semibold border-t border-gray-700 pt-1">What to do for {{ goalLabel }}</div>
        <ul class="space-y-1">
          <li v-for="(p, k) of FARMING[goal]" :key="k" class="text-gray-300">
            <GlossaryText :text="p.text" />
            <span class="text-xs whitespace-nowrap" :class="p.sure === 'unsure' ? 'text-yellow-500' : 'text-gray-500'" :title="SURE_LABEL[p.sure].help">({{ SURE_LABEL[p.sure].label }}</span><span class="text-xs text-gray-500">:
              <a v-for="(u, i) of p.sources" :key="u" href="#" class="hover:underline" :title="u" @click.prevent="openUrl(u)">{{ guideHost(u) }}{{ i < p.sources.length - 1 ? ', ' : '' }}</a>)</span>
          </li>
        </ul>
        <div class="flex items-baseline gap-2 border-t border-gray-700 pt-1">
          <span class="text-gray-200 font-semibold">Your battles</span>
          <span class="text-xs text-gray-500">from your Client.txt, on this PC only</span>
          <button v-if="battles.length" class="ui-btn ml-auto shrink-0" title="Forgets the battles kept so far (you can undo it)" @click="forgetBattles"><i class="fas fa-trash-alt" />Forget battles</button>
        </div>
        <div v-if="factionPace.length" class="text-gray-300" :title="PACE_HELP">By faction: <span v-for="(r, i) of factionPace" :key="r.faction">{{ r.name }} {{ r.text }}{{ i < factionPace.length - 1 ? '; ' : '' }}</span></div>
        <div v-if="!battles.length" class="text-gray-500">No Conquerors battles seen yet. Each battle you start is noted here with how long you spent in it.</div>
        <ul v-else class="pl-3">
          <li v-for="b of battles" :key="b.code" class="text-gray-300">{{ b.name }} <span class="text-gray-500">({{ b.runs }} {{ b.runs === 1 ? 'run' : 'runs' }}, average {{ battleTime(b.avgMs) }}, last {{ new Date(b.last).toLocaleString() }})</span></li>
        </ul>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />The faction order comes from this league's guides; the army and build order are worked out from the game's own tables, so they follow the data after each patch. The other tabs are the reference behind it.</div>
      </template>

      <!-- 1 counter advisor -->
      <template v-else-if="view === 'counter'">
        <div class="text-gray-300">Pick a battle or the enemy troops you see; get the troops that beat them, for the same Army Power on both sides.</div>
        <div class="flex flex-wrap items-center gap-2">
          <select v-model.number="battleIdx" class="cq-select">
            <option :value="-1">Pick enemy troops myself</option>
            <option v-for="b of data.battles" :key="b.i" :value="b.i">{{ b.chapter ? `Chapter ${b.chapter}: ` : '' }}{{ b.name }}</option>
          </select>
          <select v-model.number="ownFaction" class="cq-select" title="Only rank troops of this faction">
            <option :value="-1">All my troops</option>
            <option v-for="f of castleFactions" :key="f.i" :value="f.i">{{ f.name }} troops</option>
          </select>
          <label class="flex items-center gap-1 text-gray-400" title="Off: one troop against one troop, whatever their Army Power">
            <input v-model="perPower" type="checkbox">same Army Power
          </label>
        </div>
        <div v-if="battleIdx >= 0 && battle" class="text-gray-400">
          <div v-if="battle.description" class="text-gray-500 whitespace-pre-line">{{ battle.description }}</div>
          <div>Enemy line-up:
            <span v-for="(e, k) of battle.enemies" :key="k" class="mr-2 whitespace-nowrap">
              <span :class="e.front ? 'text-gray-200' : 'text-gray-400'">{{ troopName(e.troop) }}</span>
              <span class="text-gray-500" :title="UNKNOWN_N"> ({{ e.n }}?)</span><span v-if="e.wave > 1" class="text-gray-500" title="The game marks these rows separately; we think they come later in the battle, not confirmed"> later</span>
            </span>
          </div>
        </div>
        <div v-else class="flex flex-wrap gap-1">
          <input v-model="enemyFilter" class="cq-select w-40" placeholder="Find a troop">
          <button v-for="t of enemyChoices" :key="t.i" class="ui-btn"
            :class="{ 'ui-btn-on': manualEnemies.includes(t.i) }" :aria-pressed="manualEnemies.includes(t.i)" @click="toggleEnemy(t.i)">{{ t.name }}</button>
        </div>
        <div v-if="!advice.length" class="text-gray-500">Pick a battle or at least one enemy troop.</div>
        <table v-else class="w-full"><tbody>
          <tr class="text-gray-500 text-xs"><td>Troop</td><td class="text-right" :title="SCORE_HELP">Score</td><td class="text-right">Wins</td><td class="text-right">Power</td><td>Why</td></tr>
          <tr v-for="a of advice.slice(0, 12)" :key="a.troop.i" class="hover:bg-gray-700">
            <td class="pr-2 whitespace-nowrap"><span class="text-gray-200">{{ a.troop.name }}</span> <span class="text-gray-500">{{ factionName(a.troop.faction) }}</span></td>
            <td class="text-right font-mono" :class="a.score > 1 ? 'text-green-400' : 'text-gray-400'" :title="SCORE_HELP">{{ fmtRatio(a.score) }}</td>
            <td class="text-right text-gray-400" title="Enemy rows this troop beats one on one">{{ a.wins }}/{{ a.of }}</td>
            <td class="text-right text-gray-400">{{ a.troop.power }}</td>
            <td class="pl-2 text-gray-500 truncate max-w-0 w-full" :title="a.notes.join('\n')">{{ a.notes.join(', ') }}<span v-if="a.listed" class="text-yellow-300" title="On the game's own advantage list (which side has the advantage is our reading)"> · on the game's list</span></td>
          </tr>
        </tbody></table>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Uses only the rules the game writes on troops (effective against, element vs resistant or vulnerable, blocks ranged, sturdy, intangible, hits twice). Placement buffs (adjacent, aligned, in front), commanders and limits on how many of a troop you may field aren't counted.</div>
      </template>

      <!-- 2 troop compare -->
      <template v-else-if="view === 'compare'">
        <div class="text-gray-300">Pick up to three troops to see them side by side.</div>
        <div class="flex flex-wrap gap-2">
          <select v-for="k of [0, 1, 2]" :key="k" v-model.number="compareIds[k]" class="cq-select">
            <option :value="-1">{{ k ? 'Add a troop' : 'Pick a troop' }}</option>
            <optgroup v-for="g of troopsByFaction" :key="g.faction.i" :label="g.faction.i ? g.faction.name : 'No faction'">
              <option v-for="t of g.troops" :key="t.i" :value="t.i">{{ t.name }}</option>
            </optgroup>
          </select>
        </div>
        <table v-if="compared.length" class="w-full"><tbody>
          <tr><td class="text-gray-500 w-32" /><td v-for="t of compared" :key="t.i" class="text-gray-100 font-semibold pr-2">{{ t.name }}</td></tr>
          <tr v-for="r of compareRows" :key="r.label" class="hover:bg-gray-700 align-top">
            <td class="text-gray-500 pr-2 whitespace-nowrap" :title="r.help">{{ r.label }}<span v-if="r.sure" class="text-gray-600"> ({{ r.sure }})</span></td>
            <td v-for="(v, k) of r.values" :key="k" class="pr-2" :class="r.best?.[k] ? 'text-yellow-300' : 'text-gray-300'">{{ v }}</td>
          </tr>
          <tr v-if="compared.length > 1" class="align-top">
            <td class="text-gray-500 pr-2" :title="SCORE_HELP">One on one</td>
            <td :colspan="compared.length" class="text-gray-300">
              <div v-for="m of compareMatchups" :key="m.key">{{ m.text }}</div>
            </td>
          </tr>
        </tbody></table>
      </template>

      <!-- 3 faction picker -->
      <template v-else-if="view === 'factions'">
        <div class="text-gray-300">GGG doesn't publish a "best" faction. This is what each one's troops and buildings come to in the game data.</div>
        <div v-for="r of factionList" :key="r.faction.i" class="border-t border-gray-700 pt-1">
          <div class="flex items-baseline gap-2">
            <span class="text-gray-100 font-semibold">{{ r.faction.name }}</span>
            <span v-if="r.faction.town" class="text-gray-500">{{ r.faction.town }}</span>
            <span v-if="!r.faction.castle" class="text-gray-500">no castle of its own in the data</span>
            <button v-if="r.faction.castle" class="ui-btn ml-auto shrink-0" title="Opens the Castle planner with this faction's buildings" @click="planFor(r.faction.i)"><i class="fas fa-chess-rook" />Plan this castle</button>
          </div>
          <div v-if="r.faction.description" class="text-gray-400">{{ r.faction.description }}</div>
          <div class="text-gray-300">{{ r.troops }} troops; damage types {{ r.elements.join(', ') }}<span v-if="r.effectiveAgainst.length">; extra damage against {{ r.effectiveAgainst.join(', ') }}</span>.</div>
          <div class="text-gray-400">Most life per Army Power: {{ r.bestLifePerPower?.name ?? '–' }}. Most damage per Army Power: {{ r.bestDamagePerPower?.name ?? '–' }}.</div>
          <div class="text-gray-400">Counter score across the {{ r.battles }} campaign battles: <span class="font-mono text-gray-200" :title="SCORE_HELP">{{ fmtRatio(r.avgBest) }}</span><span v-if="r.buildings">; {{ r.buildings }} buildings, {{ num(r.buildCost) }} to build them all</span>.</div>
        </div>
      </template>

      <!-- 4 castle planner -->
      <template v-else-if="view === 'castle'">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-gray-300">Castle</span>
          <select :value="state.faction ?? -1" class="cq-select" @change="setFaction(Number(($event.target as HTMLSelectElement).value))">
            <option :value="-1">Pick your faction</option>
            <option v-for="f of castleFactions" :key="f.i" :value="f.i">{{ f.name }}</option>
          </select>
          <button v-if="state.plan.length || state.built.length" class="ui-btn ui-btn-quiet ml-auto" @click="clearPlan"><i class="fas fa-undo mr-1" />Clear plan</button>
        </div>
        <template v-if="state.faction != null && state.faction >= 0">
          <div class="text-gray-300">Build order <span class="text-gray-500">({{ num(planLeft) }} left of {{ num(plan.total) }}; ticking a building pulls in the ones before it)</span></div>
          <div v-if="!plan.steps.length" class="text-gray-500">Tick the buildings you want below.</div>
          <div v-for="(s, k) of plan.steps" :key="s.building.i" class="flex items-baseline gap-2">
            <span class="text-gray-500 w-5 shrink-0 text-right">{{ k + 1 }}.</span>
            <label class="flex items-baseline gap-1 cursor-pointer" :class="state.built.includes(s.building.i) ? 'text-gray-500 line-through' : 'text-gray-200'" title="Tick when built">
              <input type="checkbox" :checked="state.built.includes(s.building.i)" @change="toggleBuilt(s.building.i)">{{ s.building.name }}
            </label>
            <span v-if="s.auto" class="text-gray-500">needed first</span>
            <span v-if="s.linkedMissing.length" class="text-gray-500" :title="LINKED_HELP">· also linked: {{ s.linkedMissing.map(b => b.name).join(', ') }}</span>
            <span class="ml-auto font-mono text-gray-400">{{ num(s.building.cost) }}</span>
          </div>
          <div class="text-gray-300 pt-1">Buildings</div>
          <div v-for="b of factionBuildings" :key="b.i" class="flex items-baseline gap-2 hover:bg-gray-700">
            <label class="flex items-baseline gap-1 cursor-pointer min-w-0">
              <input type="checkbox" :checked="state.plan.includes(b.i)" @change="togglePlan(b.i)">
              <span class="text-gray-200 whitespace-nowrap">{{ b.name }}</span>
              <span class="text-gray-500 truncate" :title="buildingText(b)">{{ b.description }}</span>
            </label>
            <span class="ml-auto font-mono text-gray-400 whitespace-nowrap">{{ num(b.cost) }}<span v-if="b.resource != null" class="text-gray-500"> {{ resourceName(b.resource) }}</span></span>
          </div>
          <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Costs match poe2db for the buildings we checked. Which resource pays for a building isn't labelled in the data except for the Jade ones. Saved on this PC.</div>
        </template>
      </template>

      <!-- 5 commander tracker -->
      <template v-else-if="view === 'commanders'">
        <div class="text-gray-300">The three Commanders of Dawn. Count your wins against each and keep a note; saved on this PC.</div>
        <div v-for="c of data.commanders" :key="c.i" class="flex items-center gap-2 border-t border-gray-700 pt-1">
          <div class="min-w-0">
            <div class="text-gray-100">{{ c.title ?? c.name }}</div>
            <div v-if="c.army" class="text-gray-500">{{ c.army }}</div>
          </div>
          <div class="ml-auto flex items-center gap-1 whitespace-nowrap">
            <button class="ui-btn px-1.5" title="One win fewer" aria-label="One win fewer" @click="beat(c.name, -1)"><i class="fas fa-minus" /></button>
            <span class="font-mono text-gray-200 w-8 text-center">{{ commander(c.name).beaten }}</span>
            <button class="ui-btn px-1.5" title="One more win" aria-label="One more win" @click="beat(c.name, 1)"><i class="fas fa-plus" /></button>
          </div>
          <input :value="commander(c.name).note" class="cq-select w-56" maxlength="300" placeholder="Note (what worked)" @change="noteFor(c.name, ($event.target as HTMLInputElement).value)">
        </div>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />The game data names the commanders and their armies only. What each one fields and any bonuses aren't in it, so this is a log you keep.</div>
      </template>

      <!-- 6 Forgemark helper -->
      <template v-else-if="view === 'forgemarks'">
        <div class="text-gray-300">Which Forgemarks and Bloodmarks work on an item class, and how many you hold.</div>
        <select v-model="itemClass" class="cq-select">
          <option value="">Pick an item class</option>
          <option v-for="c of itemClasses" :key="c" :value="c">{{ c }}</option>
        </select>
        <table v-if="itemClass" class="w-full"><tbody>
          <tr v-for="c of forItemClass" :key="c.i" class="hover:bg-gray-700">
            <td class="pr-2 text-gray-200 whitespace-nowrap">{{ c.name }}</td>
            <td class="pr-2 text-gray-500">{{ c.kind === 'bloodmark' ? 'Bloodmark' : c.kind === 'upgrading' ? 'upgrades a Forgemark' : c.group }}</td>
            <td class="pr-2 text-gray-500 font-mono" :title="NUMBERS_HELP">{{ c.numbers.join(' / ') }}?</td>
            <td class="text-right whitespace-nowrap">
              <input type="number" min="0" class="cq-select w-16 text-right" :value="state.stash[stashKey(c)] ?? 0" title="How many you hold" @change="setStash(stashKey(c), ($event.target as HTMLInputElement).value)">
            </td>
          </tr>
        </tbody></table>
        <div class="flex items-center gap-2 border-t border-gray-700 pt-1">
          <span class="text-gray-200">Infused Blood</span>
          <span class="text-gray-500">not in the game data we read; a count you keep</span>
          <input type="number" min="0" class="cq-select w-16 text-right ml-auto" :value="state.stash['Infused Blood'] ?? 0" @change="setStash('Infused Blood', ($event.target as HTMLInputElement).value)">
        </div>
        <div class="text-gray-500"><i class="fas fa-info-circle mr-1" />Names and item classes are the game's own. The two numbers per row aren't labelled in the data (they may be chances or tiers), so read them as unknown.</div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { wholeNumber } from '@/web/format/numbers'
import { computed, onUnmounted, ref, watch } from 'vue'
import GlossaryText from '../glossary/GlossaryText.vue'
import { offerUndo } from '../undo/undo'
import { AppConfig } from '@/web/Config'
import {
  DATA_PATH, isCqData, distinctTroops, variantsOf, counterAdvice, matchup, factionRows, buildOrder, currenciesFor, itemClassList,
  troopElement, hitsPerAttack, fmtRatio, loadState, saveState, staleNotes, changesOf, changeLine, STATE_KEY,
  type CqData, type CqTroop, type CqBuilding, type CqCurrency, type CqState
} from './conquerors'
import { GUIDES, GUIDES_UPDATED, GUIDES_PATCH, SURE_LABEL, guideHost } from './conquerors-guides'
import { BATTLES_KEY, BATTLES_EVENT, loadBattles, saveBattles, summariseBattles, battleTime, factionResults, paceText, PACE_MIN_RUNS, type BattleStore } from './conquerors-battles'
import { GOALS, GOAL_KEY, parseGoal, adviseFactions, buildingLine, FARMING, RANKING_CAVEAT, ROLE_LABEL, CARD_SHOW_KEY, CARD_SHOW_EVENT, type Goal, type FactionAdvice } from './conquerors-advisor'

const VIEWS = [
  { id: 'advisor', label: 'Advisor' },
  { id: 'counter', label: 'Counter advisor' },
  { id: 'compare', label: 'Compare troops' },
  { id: 'factions', label: 'Factions' },
  { id: 'castle', label: 'Castle planner' },
  { id: 'commanders', label: 'Commanders' },
  { id: 'forgemarks', label: 'Forgemarks' },
  { id: 'guides', label: 'Guides' }
] as const
type View = typeof VIEWS[number]['id']
// v2 (17 Dec 2026): the new Advisor opens first once, then the last tab is kept again
const VIEW_KEY = 'deathloom.conquerors.view.v2'
const view = ref<View>((() => { try { const v = localStorage.getItem(VIEW_KEY); return VIEWS.some(x => x.id === v) ? v as View : 'advisor' } catch { return 'advisor' } })())
function setView (v: View) { view.value = v; try { localStorage.setItem(VIEW_KEY, v) } catch {} }

const SCORE_HELP = 'How much faster your troop kills the enemy than the enemy kills it (damage × hits × the game\'s damage rules ÷ life), averaged over the enemy rows. With "same Army Power" on, scaled by enemy power ÷ your power. Above 1 = you win. Orbhoarder\'s estimate, not GGG\'s.'
const UNKNOWN_N = 'A number the game stores per enemy row; not labelled (could be a count or a level).'
const LINKED_HELP = 'The game links these buildings; whether you need all, one, or they unlock each other isn\'t labelled.'
const NUMBERS_HELP = 'Two numbers the game stores per row; not labelled.'

const data = ref<CqData | null>(null)
const failed = ref(false)
// the app's refreshed copy (main/src/ConquerorsData.ts), else the one bundled with it
async function loadData (): Promise<CqData | null> {
  for (const url of ['/cq-data/conquerors.json', `${import.meta.env.BASE_URL}${DATA_PATH}`]) {
    try {
      const r = await fetch(url)
      if (!r.ok) continue
      const d: unknown = await r.json()
      if (isCqData(d)) return d
    } catch {}
  }
  return null
}
loadData().then(d => { if (d) data.value = d; else failed.value = true }).catch(() => { failed.value = true })

const troops = computed(() => data.value ? distinctTroops(data.value) : [])
const stale = computed(() => data.value ? staleNotes(data.value) : [])
const changes = computed(() => data.value ? changesOf(data.value) : null)
const changesOpen = ref(false)
const castleFactions = computed(() => data.value?.factions.filter(f => f.castle) ?? [])
function factionName (i: number) { return i ? (data.value?.factions[i]?.name ?? '') : '' }
function troopName (i: number) { return data.value?.troops[i]?.name ?? `troop ${i}` }
function num (n: number) { return wholeNumber(n) }

// 1 counter advisor
const battleIdx = ref(data.value?.battles[0]?.i ?? -1)
watch(data, d => { if (d && battleIdx.value === -1 && !manualEnemies.value.length) battleIdx.value = d.battles[0]?.i ?? -1 })
const battle = computed(() => data.value?.battles.find(b => b.i === battleIdx.value) ?? null)
const ownFaction = ref(-1)
const perPower = ref(true)
const manualEnemies = ref<number[]>([])
const enemyFilter = ref('')
const enemyChoices = computed(() => troops.value.filter(t => !enemyFilter.value || t.name.toLowerCase().includes(enemyFilter.value.toLowerCase())).slice(0, 40))
function toggleEnemy (i: number) {
  manualEnemies.value = manualEnemies.value.includes(i) ? manualEnemies.value.filter(x => x !== i) : [...manualEnemies.value, i]
}
const advice = computed(() => {
  const d = data.value
  if (!d) return []
  const enemies = battleIdx.value >= 0 ? (battle.value?.enemies.map(e => e.troop) ?? []) : manualEnemies.value
  const cands = troops.value.filter(t => ownFaction.value < 0 ? true : t.faction === ownFaction.value)
  return counterAdvice(d, enemies, cands, perPower.value)
})

// 2 compare
const compareIds = ref<number[]>([-1, -1, -1])
const troopsByFaction = computed(() => (data.value?.factions ?? []).map(f => ({ faction: f, troops: troops.value.filter(t => t.faction === f.i).sort((a, b) => a.name.localeCompare(b.name)) })).filter(g => g.troops.length))
const compared = computed(() => compareIds.value.map(i => data.value?.troops[i]).filter((t): t is CqTroop => t != null))
interface CompareRow { label: string, values: string[], sure?: string, help?: string, best?: boolean[] }
function bestOf (vals: Array<number | null>, high = true) {
  const nums = vals.filter((v): v is number => v != null)
  if (nums.length < 2) return vals.map(() => false)
  const b = high ? Math.max(...nums) : Math.min(...nums)
  return vals.map(v => v === b)
}
const compareRows = computed<CompareRow[]>(() => {
  const d = data.value
  const ts = compared.value
  if (!d || !ts.length) return []
  const n = (v: number | null) => v == null ? '–' : num(v)
  const per = (v: number | null, t: CqTroop) => v == null ? null : Math.round(v / Math.max(1, t.power))
  const names = (ids: number[], list: string[]) => ids.map(i => list[i]).join(', ') || '–'
  return [
    { label: 'Faction', values: ts.map(t => factionName(t.faction) || 'none') },
    { label: 'Ranks', values: ts.map(t => variantsOf(d, t).map(v => v.veterancy).join(', ')), sure: 'inferred', help: 'Regular / Veteran / Elite rows the game has for this troop. The game data gives all three the same stats; the 1.0.0c patch notes say Veterans have 50% and Elites 100% more Army Power' },
    { label: 'Army Power', values: ts.map(t => n(t.power)), best: bestOf(ts.map(t => t.power), false) },
    { label: 'Life', values: ts.map(t => n(t.life)), best: bestOf(ts.map(t => t.life)) },
    { label: 'Damage', values: ts.map(t => `${n(t.damage)}${hitsPerAttack(d, t) > 1 ? ' ×2' : ''}`), best: bestOf(ts.map(t => t.damage == null ? null : t.damage * hitsPerAttack(d, t))) },
    { label: 'Life per power', values: ts.map(t => n(per(t.life, t))), best: bestOf(ts.map(t => per(t.life, t))) },
    { label: 'Damage per power', values: ts.map(t => n(per(t.damage == null ? null : t.damage * hitsPerAttack(d, t), t))), best: bestOf(ts.map(t => per(t.damage == null ? null : t.damage * hitsPerAttack(d, t), t))) },
    { label: 'Damage type', values: ts.map(t => troopElement(d, t)) },
    { label: 'Tags', values: ts.map(t => t.tags.map(x => d.tags[x]?.name).join(', ') || '–') },
    { label: 'Resists', values: ts.map(t => names(t.resist, d.resistances)) },
    { label: 'Weak to', values: ts.map(t => names(t.vuln, d.resistances)) },
    { label: 'Traits', values: ts.map(t => t.props.map(p => d.properties[p]?.name).filter(Boolean).join(', ') || '–'), sure: 'inferred', help: 'Linked from an unnamed column; matches the troop descriptions for most troops' },
    { label: 'Castle cost', values: ts.map(t => t.bastionGold == null ? '–' : `${num(t.bastionGold)} gold`), best: bestOf(ts.map(t => t.bastionGold), false) },
    { label: 'Atlas cost', values: ts.map(t => t.atlasGold == null ? '–' : `${num(t.atlasGold)} gold`), best: bestOf(ts.map(t => t.atlasGold), false), help: 'Gold to recruit on the Atlas, from the game data. Patch 1.0.0c halved endgame recruit and upgrade gold, so if this data is older, expect about half' },
    { label: 'Jade', values: ts.map(t => t.jade == null ? '–' : num(t.jade)), sure: 'inferred', help: 'A cost the Karui spirit troops have instead of gold; we think it is Jade' },
    { label: 'Upgrades from', values: ts.map(t => t.from == null ? '–' : troopName(t.from)), sure: 'inferred' },
    { label: 'Game text', values: ts.map(t => t.description ?? '–') }
  ]
})
const compareMatchups = computed(() => {
  const d = data.value
  const ts = compared.value
  if (!d) return []
  const out: Array<{ key: string, text: string }> = []
  for (let a = 0; a < ts.length; a++) {
    for (let b = a + 1; b < ts.length; b++) {
      const m = matchup(d, ts[a], ts[b])
      if (m.ratio == null) continue
      const why = [...m.out.notes, ...m.in.notes.map(x => `${ts[b].name}: ${x}`)].join('; ')
      out.push({ key: `${a}-${b}`, text: `${ts[a].name} vs ${ts[b].name}: ${fmtRatio(m.ratio)}${m.ratio >= 1 ? '' : ` (${ts[b].name} wins)`}${why ? ` · ${why}` : ''}` })
    }
  }
  return out
})

// 3 factions
const factionList = computed(() => {
  const d = data.value
  if (!d) return []
  return factionRows(d).sort((a, b) => Number(b.faction.castle) - Number(a.faction.castle))
})

// shared saved state (castle plan, commanders, stash)
const state = ref<CqState>(loadState())
const onStorage = (e: StorageEvent) => { if (e.key === STATE_KEY) state.value = loadState() }
window.addEventListener('storage', onStorage)
onUnmounted(() => { window.removeEventListener('storage', onStorage) })
function update (f: (s: CqState) => void) {
  const s: CqState = JSON.parse(JSON.stringify(loadState()))
  f(s)
  saveState(s)
  state.value = s
}

// 0 advisor: your battles (backlog item 1), recorded by the overlay (char-level.ts)
const battleStore = ref<BattleStore>(loadBattles())
const battles = computed(() => summariseBattles(battleStore.value))
// backlog item 3: your own pace per faction, beside the guide picks
const PACE_HELP = `Each battle you ran is set against your average for that same battle, counting only battles you ran with two or more factions. Shown after ${PACE_MIN_RUNS} such runs. The faction is the one picked in your castle plan when the battle started.`
const factionPace = computed(() => {
  const d = data.value
  return factionResults(battleStore.value).map(r => ({
    faction: r.faction,
    name: d?.factions.find(f => f.i === r.faction)?.name ?? `Faction ${r.faction}`,
    text: r.pace != null
      ? `${paceText(r.pace)} (${r.runs} ${r.runs === 1 ? 'run' : 'runs'})`
      : `${r.runs} ${r.runs === 1 ? 'run' : 'runs'}, too few to compare yet`
  }))
})
const ownPace = computed(() => new Map(factionResults(battleStore.value)
  .filter(r => r.pace != null)
  .map(r => [r.faction, `${paceText(r.pace!)}, over ${r.timed} comparable ${r.timed === 1 ? 'run' : 'runs'}`])))
const reloadBattles = () => { battleStore.value = loadBattles() }
const onBattleStorage = (e: StorageEvent) => { if (e.key === BATTLES_KEY) reloadBattles() }
window.addEventListener('storage', onBattleStorage)
window.addEventListener(BATTLES_EVENT, reloadBattles)
onUnmounted(() => { window.removeEventListener('storage', onBattleStorage); window.removeEventListener(BATTLES_EVENT, reloadBattles) })
function forgetBattles () {
  const was = battleStore.value
  saveBattles({ battles: [] })
  battleStore.value = { battles: [] }
  offerUndo('Battles forgotten', () => { saveBattles(was); battleStore.value = was })
}

// 0 advisor
const ARMY_HELP = 'Picked from the game data for this goal: front line = most Life per Army Power (shield troops first), damage = most damage per Army Power, support = a troop that buffs allies. League start keeps to base troops from buildings up to 10,000 Supplies. Veteran and Elite troops add 50% and 100% Army Power on top.'
const goal = ref<Goal>((() => { try { return parseGoal(localStorage.getItem(GOAL_KEY)) } catch { return 'start' as Goal } })())
function setGoal (g: Goal) { goal.value = g; advOpen.value = ''; try { localStorage.setItem(GOAL_KEY, g) } catch {} }
const goalLabel = computed(() => GOALS.find(g => g.id === goal.value)?.label.toLowerCase() ?? '')
const factionAdvice = computed(() => data.value ? adviseFactions(data.value, goal.value) : [])
const advOpen = ref('')
// the card over the game (WidgetConquerorsCard.vue); the overlay hears these through storage
function showCard () {
  try { localStorage.setItem(CARD_SHOW_KEY, String(Date.now())) } catch {}
  // same window (the Conquerors tab open in the overlay): storage events don't fire there
  window.dispatchEvent(new CustomEvent(CARD_SHOW_EVENT))
}
const cardKey = computed(() => AppConfig().pob?.conquerorsCardKey ?? null)
function usePlan (f: FactionAdvice) {
  const fi = f.factionIndex
  if (fi == null) return
  const was = JSON.parse(JSON.stringify(state.value)) as CqState
  if (was.plan.length || (was.built.length && fi !== was.faction)) offerUndo('Castle plan replaced', () => { saveState(was); state.value = was })
  update(s => { s.built = fi === was.faction ? s.built : []; s.faction = fi; s.plan = [...f.build.picked] })
  setView('castle')
}

// 4 castle planner
function planFor (faction: number) { setFaction(faction); setView('castle') }
function setFaction (f: number) {
  if (f === state.value.faction) return
  update(s => { s.faction = f >= 0 ? f : null; s.plan = []; s.built = [] })
}
const factionBuildings = computed(() => (data.value?.buildings ?? []).filter(b => b.faction === state.value.faction))
const plan = computed(() => data.value ? buildOrder(data.value, state.value.plan) : { steps: [], total: 0 })
const planLeft = computed(() => plan.value.steps.filter(s => !state.value.built.includes(s.building.i)).reduce((n, s) => n + s.building.cost, 0))
function togglePlan (i: number) { update(s => { s.plan = s.plan.includes(i) ? s.plan.filter(x => x !== i) : [...s.plan, i] }) }
function toggleBuilt (i: number) { update(s => { s.built = s.built.includes(i) ? s.built.filter(x => x !== i) : [...s.built, i] }) }
function clearPlan () {
  const was = JSON.parse(JSON.stringify(state.value)) as CqState
  offerUndo('Castle plan cleared', () => { saveState(was); state.value = was })
  update(s => { s.plan = []; s.built = [] })
}
function resourceName (i: number) { return i === 2 ? 'Jade' : '' }
function buildingText (b: CqBuilding) {
  const req = b.requires != null ? `\nNeeds: ${data.value?.buildings[b.requires]?.name ?? '?'}` : ''
  const stats = b.stats.length ? `\nGame stats: ${b.stats.map(s => `${s.id} ${s.value ?? ''}`).join(', ')}` : ''
  return `${b.description ?? ''}${req}${stats}`
}

// 5 commanders
function commander (name: string) { return state.value.commanders[name] ?? { beaten: 0, note: '' } }
function beat (name: string, by: number) { update(s => { const c = s.commanders[name] ?? { beaten: 0, note: '' }; s.commanders[name] = { ...c, beaten: Math.max(0, c.beaten + by) } }) }
function noteFor (name: string, note: string) { update(s => { const c = s.commanders[name] ?? { beaten: 0, note: '' }; s.commanders[name] = { ...c, note: note.slice(0, 300) } }) }

// 6 Forgemarks
const itemClass = ref('')

// 7 guides
const guideOpen = ref('')
const shownGuides = computed(() => guideOpen.value ? GUIDES.filter(g => g.id === guideOpen.value) : GUIDES)
function openUrl (url: string) { window.open(url) }
const itemClasses = computed(() => data.value ? itemClassList(data.value) : [])
const forItemClass = computed(() => data.value && itemClass.value ? currenciesFor(data.value, itemClass.value) : [])
function stashKey (c: CqCurrency) { return c.group ? `${c.name} (${c.group})` : c.name }
function setStash (key: string, v: string) {
  const n = Math.max(0, Math.min(99999, Math.floor(Number(v) || 0)))
  update(s => { s.stash = Object.fromEntries(Object.entries({ ...s.stash, [key]: n }).filter(([, v]) => v > 0)) })
}
</script>

<style scoped>
.cq-select {
  @apply bg-gray-900 border border-gray-600 rounded px-1 text-gray-200;
}
</style>
