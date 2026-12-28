# Round 17: fine detail, held woods, and the quiet

## The quiet between shots
- Zoom in (camera under 85 m, fully in at 38 m) and, once nothing sharp has sounded for 1.5 to 6 seconds, music falls to as little as 14%, birds, crickets, distant battle, sirens and fires to 20%, motors to 70%. Wind comes up by half.
- The first shot, round or blast to break at least 1.1 s of that plays up to 1.45 times as loud, with a short echo. The next ones play as normal, and a sustained firefight fills the mix back in.
- A lone rifle 200 to 650 m off can be heard in the quiet, only from your own side or an enemy already seen: it never gives away a hidden one.
- All made in code (`src/audio/still.ts`), nothing from ElevenLabs.

## Stands of gums a squad can hold
- Eight, four a side, each with a twin turned about the centre: near the brewery and chip shop approaches and on the two flanks. None is within 200 m of the oval; the grandstand and gym are still the only things to hold there.
- Two squads each. Cover is weaker than a house (32% of rifle damage gets through, against 20%), and the squad sees from the ground, not from an upstairs window.
- They burn, and catch from grass fires sooner than houses. Knocked down, the trees fall and the squad is thrown out. A heavy tank can push through an empty one.
- The label reads "In the trees". No glass, lamps, civilians or stray missiles use them.

## Fine detail on vehicles (409 details, 130 of them moving)
- Files: `src/parts/e-aus.ts`, `e-pact.ts`, `e-air.ts`; how it works: `src/render/details.ts` and `bits.ts`; check with `scripts/check-details.ts <file>` (limit 2600 extra triangles a vehicle).
- Still pieces are merged into the vehicle and cost no extra draws. Moving ones (aerials, cloth, chains, fans, lamps, search heads) are animated on the graphics card and hidden beyond 170 m.
- Full numbered list at the end.

## Trees, grass and natives (58 details)
- Three shapes for each gum, each with a burnt twin; lean, height, crown and bark differ tree by tree. Four grasses in drifts. One shared gust moves ground, grass, trees and natives together.
- Natives (`x-natives.ts`): kangaroo paw, grass tree, bottlebrush, wattle, banksia, saltbush, tea-tree, lomandra, flax lily, bracken, reeds, daisies, bark, branches, saplings, leaf litter. They flatten, char and vanish in craters. Decoration only: no cover. Off on low quality.

## Streets, signs and brick (95 details written)
- Buildings differ by wall, roof and trim tint, mended brick, damp, curtains, taped glass, rust and leak patches; houses, shops and sheds gained small fittings, ghost signs and trade names.
- Street life (`x-streetlife.ts`): posters, noticeboards, sandwich boards, bus stops, bins, street blades, and screens that go off with the power. 359 pieces of 36 kinds on this map.

## Checks
- 169 tests pass; 0.78 ms a tick.
- 108 matches: Australia 55, Pact 53, median 14.7 min.
- Frame time at ten minutes, High, 1024x768, three seeds each: round 16 14.8 ms, round 17 15.6 ms. Compare versions over several seeds or a staged scene: one late battle can differ from another by 5 ms.

## All 409 vehicle details

**apache** (23)
1. boom rivet lines
2. boom inspection hatches
3. fuel filler
4. riveted flank doublers
5. gun gas staining
6. gearbox oil streaks
7. pylon sway braces
8. rocket pod umbilicals
9. wing tie-down rings
10. mission tally
11. cockpit sill screws
12. boot scuffs under the steps
13. fin number
14. fin exhaust wash
15. tyre creep marks
16. hub bolt circle
17. blade colour tape
18. droop stops
19. whip aerial aft of the deck (moves)
20. gearbox oil cooler fan (moves)
21. gear pin ribbons (move)
22. tailplane static wicks (move)
23. spine position lamp (moves)

**tiger** (23)
24. boom rivet lines
25. tail cone hatches
26. fuel filler
27. second windscreen wiper
28. nacelle oil streaks
29. riveted repair plates
30. mission tally
31. launcher sway braces
32. launcher igniter leads
33. gun gas staining
34. cockpit sill screws
35. battery door and stencil
36. wing walkway tread
37. endplate numbers
38. tyre creep marks
39. hub bolt circle
40. blade colour tape
41. droop stops
42. whip aerial aft of the deck (moves)
43. deck cooling fan (moves)
44. wingtip lug strap (moves)
45. endplate static wicks (move)
46. spine position lamp (moves)

**littlebird** (22)
47. boom rivet lines
48. engine clamshell latches
49. fuel filler
50. mission tally
51. skid wear
52. skid step treads
53. skid leg clamps
54. gun gas staining
55. engine oil streaks
56. boom doubler
57. windscreen bow screws
58. tail warning band
59. gun beam cable
60. ammunition can stencils
61. hub bolt circle
62. blade colour tape
63. droop stops
64. boom whip aerial (moves)
65. loose harness tails (move)
66. oil cooler fan (moves)
67. tailplane static wicks (move)
68. boom position lamp (moves)

**apache_e** (20)
69. wing flush fasteners
70. nose static ports
71. beak panel joints
72. avionics door
73. trunk serials
74. wing walk lines
75. canopy rail screws
76. pod hoist lugs
77. pod lot numbers
78. sortie chevrons
79. fin formation strips
80. left nozzle index marks
81. right nozzle index marks
82. gun breech fasteners
83. flap hinge wear marks
84. exhaust seal petals (move)
85. incidence vanes (move)
86. trunk relief louvres (move)
87. wingtip static wicks (move)
88. tail position lamp (moves)

**tiger_e** (20)
89. wing flush fasteners
90. wing panel joints
91. crown access hatches
92. crown stencils
93. prow static ports
94. prow air data probes
95. engine bay doors
96. tail serials
97. intake lip screws
98. boarding footmarks
99. canopy frame screws
100. nozzle heat tint
101. left fan lip bolts
102. right fan lip bolts
103. sortie chevrons
104. warning receiver head (moves)
105. engine relief louvres (move)
106. nozzle paddle trims (move)
107. ventral blade wicks (move)
108. spine position lamp (moves)

**littlebird_e** (23)
109. flank armour bolts
110. neck hatches
111. unit numbers
112. shoulder plate screws
113. shoulder stencils
114. cheek plate bolts
115. brow edge wear
116. brow access hatch
117. stack heat tint
118. arm coolant hoses
119. claw ram wear
120. lamp rack bolts
121. left fan lip bolts
122. right fan lip bolts
123. left fan tilt datum
124. right fan tilt datum
125. gun housing screws
126. crown warning head (moves)
127. crown datalink whips (move)
128. neck cooling fan (moves)
129. stub fin wicks (move)
130. aft relief louvres (move)
131. tail position lamp (moves)

**ute** (21)
132. swag on the roof
133. UHF aerial
134. footy scarf
135. canvas water bag
136. mug on the headboard
137. front mud flaps
138. loose exhaust tip
139. swag strap tail
140. charcoal tally on the door
141. stencilled call sign
142. tape on the dead headlamp
143. riveted guard patch
144. shovel on the tub
145. high-lift jack
146. fuel filler and tether
147. rope hooks
148. rope on the sandbags
149. taped aerial lead
150. bonnet clips
151. range card behind the shield
152. rag on the gun post

**boxer** (24)
153. radio whip on the bustle
154. air marker panel
155. mug on the basket
156. laser warning head
157. crew compartment fan
158. ramp warning lamp
159. safety chain on the tow eye
160. swag on the bustle
161. turret call sign
162. chalk tally
163. shovel on the flank
164. axe on the flank
165. crowbar on the flank
166. replacement skirt panel
167. fire extinguisher
168. driver scope hoods
169. recovery strap on the glacis
170. turret lifting rings
171. cheek welds
172. sight cable
173. worn step treads
174. exhaust warning stencil
175. rear grab handles
176. hull drain plugs

**abrams** (23)
177. spare radio whip
178. air marker panel
179. mug on the bustle rack
180. tags on the loader rail
181. roof camera ball
182. auxiliary power fan
183. shackles on the nose
184. crew phone lamp
185. hat on the bustle rack
186. spare track shoes
187. shovel on the back deck
188. crowbar on the back deck
189. driver scope hoods
190. bolted cheek patch
191. chalk tally on the cheek
192. identification panel
193. sight cable
194. tie-down rings on the roof
195. blow-off panel stencils
196. fuel cap tethers
197. worn fender edges
198. jack block
199. rear stencil

**nasams** (22)
200. width marker whip
201. wind gauge
202. identification sensor
203. safety pin streamers
204. launcher ready lamp
205. launcher fault lamp
206. power unit on the tray
207. shackles on the bumper
208. launcher data cable
209. cable gland plate
210. fire extinguisher
211. earthing spike and lead
212. wheel chocks
213. north mark on the tray
214. replacement door skin
215. door stencil
216. tyre pressure marks
217. crowbar on the sill
218. worn side steps
219. roof tie-down rings
220. net bag behind the cab
221. chalk tally on the tail

**swarm** (24)
222. second cab aerial
223. exhaust rain flap
224. container extractor fan
225. faded safety vest
226. twistlock tags
227. rear safety chains
228. launch cell status lamp
229. drone tracking head
230. container number
231. launch tally
232. welded wall patch
233. tie-down chains
234. tarp hooks along the rail
235. side reflectors
236. swag on the cab roof
237. windscreen sun visor
238. cab grab handles
239. air lines behind the cab
240. extinguisher by the leg
241. cab door call sign
242. faded hazard plate
243. worn cab steps
244. field-spliced loom
245. bent frame gusset

**hercules** (25)
246. recovery net aerial
247. tag line on the hook
248. oily rag on the boom rest
249. mug on the boom rest
250. chains on the stern
251. cab ventilator fan
252. heater pipe flap
253. winch power lamp
254. hat on the locker
255. timber packing
256. shovel on the back wall
257. sledgehammer on the back wall
258. snatch block
259. chalk recovery tally
260. blade repair plate
261. worn blade markings
262. boom hydraulic hoses
263. load limit stencil
264. fire extinguisher
265. hull drain plugs
266. roof lifting rings
267. worn roof edges
268. visor stencil
269. ammunition tins on the roof
270. tool roll on the winch

**ute_e** (23)
271. coolant line and clips
272. capacitor vents
273. deck cooling fan
274. terrain search fin
275. laser warning receivers
276. quarter-turn access panel
277. maker's plate
278. cell bay stencil
279. umbilical socket
280. umbilical cap on its lanyard
281. status lamps
282. stub aerial
283. earthing strap
284. wiring loom between the wheels
285. sight glass
286. primer patch
287. worn nose edge
288. rust below the grille
289. heat stain by the louvres
290. sight hood
291. round counter
292. sight cable
293. arming ribbon

**boxer_e** (25)
294. nose coolant line
295. trim vane scuffs
296. laser warning receivers
297. terrain search head
298. deck cooling fan
299. pod numbers
300. maker's plate
301. earthing straps
302. umbilical socket
303. umbilical cap on its lanyard
304. exhaust rain flap
305. heat stain behind the exhaust
306. stub aerial
307. ceramic tile seams
308. replaced tiles in primer
309. coolant sight glass
310. quarter-turn access panels
311. driver's status lamps
312. rust runs on the stern
313. handling stencil
314. proximity blister
315. threat search fin
316. launcher feed hoses
317. cheek numbers
318. loose rack strap

**abrams_e** (23)
319. skirt patches
320. skirt lacing
321. rippling skirt hem
322. engine deck coolant line
323. crew bay cooling fan
324. stowage vent flaps
325. stowage stencils
326. quarter-turn deck panels
327. stern earthing strap
328. umbilical socket
329. umbilical cap on its lanyard
330. maker's plate
331. replaced bricks in primer
332. brick numbers
333. heat stain over the exhaust
334. worn fender edges
335. proximity search fin
336. laser warning receivers
337. roof status lamps
338. stub aerial
339. hanging tow links
340. loose net tail
341. rear quarter stencil

**nasams_e** (23)
342. deck cooling fans
343. launcher coolant lines
344. bonnet search head
345. power unit lamps
346. umbilical socket
347. umbilical cap on its lanyard
348. maker's plate
349. quarter-turn flank panels
350. locker stencils
351. rippling lift skirt
352. earthing strap
353. pad numbers
354. heat stain behind the exhaust
355. nose laser warning receivers
356. stub aerial
357. worn bumper
358. primer patch
359. launcher feed hoses
360. yoke stencils
361. interrogator fin
362. tube pressure gauges
363. tube batch stencils
364. loose strap end

**aegis_e** (22)
365. mast coolant lines
366. capacitor cooling fan
367. quarter-turn pod panels
368. rippling lift skirt
369. skirt lacing
370. laser warning receivers
371. bow search head
372. charge state lamps
373. cab stub aerial
374. maker's plate
375. capacitor numbers
376. umbilical socket
377. umbilical cap on its lanyard
378. coolant sight glasses
379. ceramic tile seams
380. replaced tiles in primer
381. stern earthing straps
382. rattling stern louvres
383. heat stain below the louvres
384. swinging bow tow links
385. worn pod edges
386. handling stencils

**hercules_e** (23)
387. skirt patches
388. skirt lacing
389. rippling skirt hem
390. crane hydraulic lines
391. winch oil cooler fan
392. locker lamps
393. crane levers
394. boom sling chain
395. boom load stencils
396. boom end pennant
397. rust runs on the spade
398. primer plate on the cab
399. quarter-turn bow panel
400. maker's plate
401. hydraulic socket
402. hydraulic cap on its lanyard
403. crane oil sight glass
404. cab stub aerial
405. cab search head
406. stern earthing strap
407. worn bow lip
408. heat stain by the exhaust
409. sight hood
