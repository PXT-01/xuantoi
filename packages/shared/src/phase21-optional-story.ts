import type { QuestDef } from './quests';
import type { StoryChoice } from './phase21-main-choices';
import {
  phase21Objective, phase21ReachableTarget, phase21Requirements, phase21Step, phase21TargetName,
  type LocaleText, type Phase21QuestRecord,
} from './phase21-quest-story';

type Topic = readonly [titleVi: string, titleEn: string, situationVi: string, situationEn: string];
type OptionalKind = 'side' | 'branch' | 'hidden';

// Four local problems per chapter. Each existing row takes one problem and adds its own task.
const topics: readonly (readonly Topic[])[] = [
  [
    ['Đèn ngoài Hậu Sơn', 'Lanterns on the Rear Mountain', 'Các tân đệ tử trông đèn để tìm đường về, nhưng hai trụ ở lối thấp đã tắt từ ca gác trước.', 'New disciples follow lanterns home, but the two posts on the lower trail have been dark since the last watch.'],
    ['Phần lương còn thiếu', 'Missing Rations', 'Phần lương khô dành cho người tới muộn hụt mất một túi. Người gùi muốn tìm nguyên do trước khi kho đổi ca.', 'A bag of rations for late arrivals is missing. The porter wants to know what happened before the storehouse changes shifts.'],
    ['Tin từ Sơn Cốc', 'News from Mountain Valley', 'Hai người gác báo giờ nước dâng khác nhau. Nếu chọn nhầm đường, đoàn tập sau sẽ gặp bờ sụt.', 'Two lookouts disagree on when the water rose. If the route is wrong, the next training group will walk into the collapse.'],
    ['Lượt gác của người mới', 'The Newcomers’ Watch', 'Người mới muốn nhận ca gác nhưng chưa ai chỉ họ đường nghỉ khi chuông báo. Một người ngoại môn chịu đứng ra hướng dẫn.', 'The new recruits want a watch shift and nobody has shown them where to take shelter when the bell sounds. An outer disciple offers to teach them.'],
  ],
  [
    ['Một nhịp khí lạ', 'An Unfamiliar Qi Pulse', 'Chỗ thử ở Sơn Cốc rung theo hai nhịp. Người trông đàn muốn đo một lần riêng trước khi cho lớp tập vào.', 'The test site in Mountain Valley pulses at two speeds. Its keeper wants a separate reading before admitting the class.'],
    ['Dấu mờ trên găng', 'A Faint Mark on a Glove', 'Dấu mờ xuất hiện trên găng của người giữ mẫu. Họ cần biết dấu đến từ hạt giống hay từ vật họ vừa nhặt.', 'A faint mark appears on the sample keeper’s glove. They need to tell whether it came from the seed or something they handled.'],
    ['Lò đan ca tối', 'The Night Shift at the Furnace', 'Một mẻ thuốc chậm làm nhóm luyện tập dồn về cùng một trạm. Người giữ lò cần hỗ trợ trước ca thử tiếp.', 'A delayed batch sends every training group to the same post. The furnace keeper needs help before the next test.'],
    ['Trở lại nhịp thở', 'Find the Breath Again', 'Một đệ tử nghe tiếng chuông vẫn không giữ được nhịp. Họ muốn thử ở chỗ yên với người sẵn sàng dừng theo tín hiệu.', 'A disciple cannot keep time with the bell and wants to try somewhere quiet with a partner who will honor a stop signal.'],
  ],
  [
    ['Ca gác của Hàn Dạ', 'Hàn Dạ’s Watch', 'Hàn Dạ dùng sổ cũ để giao người cho ca trực. Đường vừa bị sửa cần được kiểm tra trước khi đổi phiên.', 'Hàn Dạ assigns the watch from an old roster. A repaired route needs checking before the changeover.'],
    ['Chuyến hàng có hai giấy', 'A Shipment with Two Manifests', 'Các trạm giữ hai bản kê khác nhau cho cùng một chuyến. Vạn Kim Nương muốn xác nhận phần hàng đã đến.', 'Two posts hold conflicting manifests for the same shipment. Vạn Kim Nương needs to confirm what actually arrived.'],
    ['Cờ hiệu lệch hướng', 'The Turned Pennant', 'Một lá cờ bị đặt lại khiến người gùi đi vòng qua bờ sụt. Người coi đường muốn tìm chỗ phát sinh nhầm lẫn để sửa lại mốc.', 'A shifted pennant sends porters around the collapsed bank. The trail keeper wants to find where directions went wrong and fix the markers.'],
    ['Việc chưa có người nhận', 'The Unclaimed Shift', 'Hai tổ đều tưởng trạm bên kia đã nhận việc. Đệ tử ngoài môn cần một người giúp kết thúc ca mà họ đang gánh thay.', 'Both teams thought the other post took the shift. Outer disciples need help finishing the watch they covered.'],
  ],
  [
    ['Vệt đỏ trong giếng', 'Red Traces in the Well', 'Giếng cũ đổi màu khi ánh đỏ chiếu tới. Người giữ trạm muốn kiểm tra nguồn trước khi cho dân lấy nước trở lại.', 'The old well changes color in the red light. Its keeper wants to check the source before opening it to water carriers.'],
    ['Một tên còn sót', 'One Surviving Name', 'Một cái tên chỉ còn ở mép bản dập. Người chép muốn đối chiếu với một nhân chứng trước khi đưa vào danh sách.', 'One name survives at the edge of the rubbing. The copyist wants a witness to confirm it before it enters the list.'],
    ['Dấu gác của người cũ', 'A Former Keeper’s Mark', 'Ấn phụ còn lưu ký hiệu người từng giữ cửa. Người đọc bia muốn tìm vị trí đặt bản ghi để đường rút vẫn được giữ kín.', 'A smaller seal records the former gatekeeper. The reader wants to store a copy where it will keep the retreat private.'],
    ['Tàn sáng Huyết Nguyệt', 'Afterglow of the Blood Moon', 'Một vệt sáng còn lưu lại sau khi người rời bí cảnh. Trạm gác cần biết nó báo đường rút hay kéo thêm yêu thú tới.', 'A trail of light lingers after the expedition leaves. The watch has to tell whether it marks the retreat or draws beasts in.'],
  ],
  [
    ['Đồ dùng của người bị giữ', 'A Prisoner’s Belongings', 'Một người lưu vong nhận ra dấu nhà mình trên đồ lấy từ chỗ giam. Họ muốn kiểm tra xem tên chủ cũ có còn giữ được.', 'An exile recognizes a family mark among belongings from the prison and asks if the owner’s name can still be recovered.'],
    ['Một lối về cho hai bên', 'Safe Passage for Both Sides', 'Hai nhóm không tin nhau nhưng phải đi qua cùng một đoạn đường. Người trực muốn thống nhất cách tránh để ai bị kẹt lại.', 'Two groups distrust each other and share a single route. The keeper needs an arrangement that leaves nobody trapped.'],
    ['Vết khí chưa nguội', 'A Trace Still Warm', 'Huyết khí còn đọng làm người đứng gần chóng mặt. Đội canh muốn xử lý nguồn trước khi cho người làm chứng trở lại.', 'Residual blood qi makes people dizzy. The watch wants to deal with the source before a witness returns.'],
    ['Lời nhắn trước đối chất', 'A Message Before Testimony', 'Một người ghi sổ để lại lời nhắn rồi rời trạm. Nhóm cần lần theo dấu để biết người ấy muốn tránh nguy hiểm hay chuyển lời cho người khác.', 'A copyist leaves a message before departing. The party must trace it to tell whether they fled danger or meant to warn someone else.'],
  ],
  [
    ['Tổ đo Ngũ Hành', 'The Five Elements Survey', 'Ca đo thứ hai thiếu phần đối chứng vì người trước rút sớm. Tổ khảo sát cần bù chứng cứ trước khi đổi nhịp đàn.', 'The second survey has no control because its first operator withdrew early. The team needs evidence before changing the altar pulse.'],
    ['Dấu khóa lặp lại', 'A Repeating Lock Signal', 'Người đo phát hiện một tín hiệu cứ quay lại đúng cùng nhịp. Họ muốn loại trừ ảnh hưởng của yêu khí quanh điểm đo.', 'A signal returns in the same rhythm. The surveyors want to rule out interference from nearby beasts.'],
    ['Vật tư cho ca kế', 'Supplies for the Next Shift', 'Tổ sau sắp nhận việc khi mạch khí vẫn đang chạy. Người trực cần chuẩn bị một lối thay ca và phần vật tư đủ dùng.', 'The next watch is due while the current is still flowing. The operator needs a safe changeover and enough supplies.'],
    ['Điểm nối nóng lên', 'The Heating Junction', 'Một điểm nối nóng lên trước lúc chuông báo. Tìm cách xác nhận dấu báo sớm để tổ trực có thêm thời gian rời vị trí.', 'A junction heats before the alarm. Confirm its early warning so the watch has more time to leave.'],
  ],
  [
    ['Dấu hạt giống trên áo', 'A Seed Mark on the Sleeve', 'Một người trực thấy dấu hạt giống hiện trên áo khi nhận ca. Họ muốn xác định lúc tín hiệu bắt đầu trước khi vào lại tâm cảnh.', 'A watcher finds the seed’s mark on their sleeve at changeover. They want to know when the signal began before returning to the mindscape.'],
    ['Điều ký ức bỏ sót', 'What the Memory Leaves Out', 'Một chỗ trống trong ký ức trùng tên người đã gác ngoài cửa. Hỏi thêm người biết ca cũ có thể xác định chuyện đã xảy ra.', 'A gap in the memory matches the name of an outer guard. Someone who remembers the old watch may know what happened.'],
    ['Đường trở về còn mở', 'Keep the Way Back Open', 'Tổ bên trong yêu cầu giữ một lối rút cho tới khi họ ra hiệu. Người gác cần hỗ trợ ở các mốc vừa đổi nhịp.', 'The inner party asks the watch to keep a retreat open until they signal. The guards need help at markers whose rhythm has changed.'],
    ['Tín hiệu Mộc Thanh Y chọn', 'Mộc Thanh Y’s Signal', 'Mộc Thanh Y đã chọn tín hiệu dừng của mình. Người hộ đạo muốn thử tín hiệu qua một ca ngắn trước khi trở lại cửa ký ức.', 'Mộc Thanh Y has chosen her stop signal. A guardian wants a short rehearsal before returning to the memory gate.'],
  ],
  [
    ['Nét khắc tầng ngoài', 'An Inscription on the Outer Layer', 'Một dòng trong lớp khắc ngoài nói về cách gọi đội về. Người giữ bản đồ muốn giữ một bản ở trạm bên dưới.', 'A line on the outer inscription describes how to call the party back. The map keeper wants a copy at the lower post.'],
    ['Chỗ trống trong kinh lâu', 'A Gap in the Scripture Hall', 'Một đoạn kinh bị trả vào sai chỗ sau ca trước. Người coi bản chép cần biết sổ đã thiếu gì trước khi tầng ấn mở.', 'A scripture went back in the wrong place after the last shift. The copyist needs to know what the record lost before the seal opens.'],
    ['Hẹn với sứ giả', 'A Meeting with the Envoy', 'Sứ giả nhờ dành một lượt qua cửa cho đoàn của hắn. Trạm canh cần xác nhận các mốc an toàn trước khi cho người tới.', 'The envoy asks for passage for his group. The watch needs to confirm its safety markers before the party approaches.'],
    ['Nhịp cửa Hoa Thiên Sơn', 'The Pulse of the Mountain Gate', 'Cánh ngoài giật nhẹ khi lò phụ đổi nhịp. Người gác muốn kiểm tra điểm neo trước khi cho ca mở ấn đi tiếp.', 'The outer gate jolts when the reserve forge changes rhythm. A guard wants the anchor checked before the opening proceeds.'],
  ],
];

const optionalDecisions: readonly (readonly StoryChoice[])[] = [
  [
    ['escort_now', 'Dành người đưa qua lối thấp', 'Escort them along the lower trail', 'Người đi được hộ tống ngay. Trạm cử thêm một người ở lại giữ đèn.', 'The party gets an escort now and the post leaves someone to tend the lights.'],
    ['wait_at_post', 'Đợi nhóm sau ở trạm canh', 'Wait for the next group at the post', 'Nhóm nghỉ ở trạm và tập trung người để đi cùng ca đổi.', 'The group shelters at the post and joins the next relief team.'],
  ],
  [
    ['measure_together', 'Thử lại với người chứng kiến', 'Repeat the test with a witness', 'Người đứng xem ghi mốc giờ để lần đo tiếp theo đối chiếu.', 'A witness records the time for the next reading to compare.'],
    ['pause_the_test', 'Dừng đo để kiểm tra vật thử', 'Pause to check the sample', 'Vật thử được giữ riêng đến khi người phụ trách xác nhận có thể dùng lại.', 'The sample stays separate until the keeper clears it for reuse.'],
  ],
  [
    ['notify_both_posts', 'Báo cả hai trạm giữ sổ', 'Notify both record posts', 'Hai trạm cùng giữ bản kê và nhận lịch đổi ca đã cập nhật.', 'Both posts retain their manifests and receive the updated watch schedule.'],
    ['resolve_at_handoff', 'Giải quyết tại điểm bàn giao', 'Resolve it at the handoff', 'Người bàn giao xác nhận phần họ chịu trách nhiệm trước khi chuyến hàng tiếp tục.', 'The handoff crew confirms its part before freight moves again.'],
  ],
  [
    ['share_the_copy', 'Gửi bản dập cho người liên quan', 'Share the rubbing with those named', 'Người trong lời khai xem được dấu và tự chọn phần họ muốn xác nhận.', 'The people named can inspect the mark and choose what to confirm.'],
    ['hold_the_copy', 'Giữ bản dập ở trạm gác', 'Keep the rubbing at the post', 'Trạm ghi nơi giữ bản dập để đoàn quay lại kiểm tra khi sẵn sàng.', 'The post records where the rubbing is held for the party to verify later.'],
  ],
  [
    ['offer_protection', 'Dẫn người gặp riêng đến trạm', 'Escort them to a private meeting', 'Người làm chứng nói ở một chỗ kín và có đường về được bảo vệ.', 'The witness speaks in private and has a guarded route home.'],
    ['bring_a_witness', 'Mời người chứng kiến trung lập', 'Invite a neutral witness', 'Cuộc gặp có người xác nhận độc lập và kết thúc cùng giờ đã hẹn.', 'An independent witness attends and the meeting ends at the agreed time.'],
  ],
  [
    ['recheck_now', 'Đo bù ngay khi trạm còn người', 'Repeat the reading while staffed', 'Tổ đo có thêm một số liệu để so trước khi giao việc.', 'The survey team gets one more reading before passing the watch on.'],
    ['rotate_first', 'Thay người rồi mới tiếp tục', 'Rotate the watch first', 'Người trực được nghỉ. Tổ mới nhận phần đo còn thiếu.', 'The watchers rest while their relief takes the outstanding reading.'],
  ],
  [
    ['rehearse_signal', 'Thử tín hiệu với cả tổ', 'Rehearse the signal together', 'Cả tổ nhận ra tín hiệu dừng trước khi có người vào trong.', 'The party recognizes the stop signal before anyone enters.'],
    ['post_a_lookout', 'Cử một người chờ ngoài cửa', 'Post a lookout outside', 'Người giữ lối về biết khi nào phải gọi cả tổ rời chỗ.', 'The lookout knows when to call the party back.'],
  ],
  [
    ['keep_copies', 'Lưu bản ở cả trạm trên và dưới', 'Keep copies at both posts', 'Hai trạm có bản dự phòng để đối chiếu nếu mất liên lạc.', 'Both posts have a backup reading if they lose contact.'],
    ['verify_at_gate', 'Xác nhận bản tại cửa tầng ngoài', 'Verify the record at the outer gate', 'Người mở cửa đối chiếu mốc ngay tại chỗ trước khi bàn giao.', 'The gatekeeper checks the marker in person before the handoff.'],
  ],
];

type OptionalText = {
  title: LocaleText;
  situation: LocaleText;
  takeAction?: readonly StoryChoice[];
};

export function phase21OptionalQuest(
  input: Phase21QuestRecord,
  kind: OptionalKind,
  text?: OptionalText,
): QuestDef {
  const chapter = Number(input.prerequisiteQuestKey?.slice(10, 12)) - 1;
  const topicIndex = kind === 'side'
    ? (Number(input.key.slice(-3)) - 1) % 4
    : Number(input.chainKey?.slice(-1));
  const realmOrder = Math.max(1, input.requiredRealmOrder);
  const options = text?.takeAction ?? optionalDecisions[chapter];
  const steps = input.steps.map((step) => phase21Step(
    { ...step, targetId: phase21ReachableTarget(step, realmOrder) },
    step.kind === 'choice' ? options : undefined,
  ));
  const [objective, objectiveEn] = phase21Objective(steps);
  const [requirement, requirementEn] = phase21Requirements(input);
  const [theme, themeEn, circumstance, circumstanceEn] = topics[chapter][text ? 0 : topicIndex];
  const namedTarget = steps.find((step) => step.kind !== 'choice') ?? steps[0];
  const [target, targetEn] = phase21TargetName(namedTarget);
  const [name, nameEn] = text?.title ?? [theme + ' · ' + target, themeEn + ' · ' + targetEn];
  const [description, descriptionEn] = text?.situation ?? [circumstance, circumstanceEn];
  const trigger = kind === 'branch' || kind === 'hidden' ? requirement : undefined;

  return {
    ...input, kind, name, nameEn, description, descriptionEn, objective, objectiveEn,
    requirement, requirementEn, loreSummary: description,
    startNpcKey: input.startNpcKey ?? input.giverNpcKey,
    endNpcKey: input.endNpcKey ?? input.giverNpcKey,
    steps, ...(trigger ? { trigger } : {}),
  };
}
