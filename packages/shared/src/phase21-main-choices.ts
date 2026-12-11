export type StoryChoice = readonly [
  key: string, labelVi: string, labelEn: string, consequenceVi: string, consequenceEn: string,
];

type ChoicePair = readonly [StoryChoice, StoryChoice];

// The three decisions per chapter belong to quests 03, 08, and 13.
const choices: readonly (readonly ChoicePair[])[] = [
  [
    [
      ['visit_privately', 'Hẹn người giữ sổ ở trạm', 'Meet the keeper at the post', 'Lăng Vân Sinh lấy được lời chứng kín trước khi người giữ sổ trở lại ca.', 'Lăng Vân Sinh takes private testimony before the keeper returns to duty.'],
      ['compare_rosters', 'Đối chiếu hai bản danh sách', 'Compare both rosters', 'Bản kê xác nhận có tên bị gạch. Người giữ sổ chưa phải đứng ra làm chứng.', 'The rosters confirm a name was struck off. The keeper can stay out of the testimony.'],
    ],
    [
      ['injured_first', 'Đưa người bị thương qua trước', 'Take the wounded across first', 'Nhóm bị thương được nghỉ tại trạm. Người thu hái chờ lượt sau bên bờ.', 'The wounded reach shelter. The gatherers wait on the bank for the next crossing.'],
      ['gatherers_first', 'Đưa người mở lối qua trước', 'Send the trail crew across first', 'Người thu hái sửa chỗ trơn để lượt đưa cáng qua an toàn hơn.', 'The gatherers repair the slippery footing before the stretchers cross.'],
    ],
    [
      ['restore_name', 'Ghi lại tên người canh ấn', 'Restore the keeper’s name', 'Tên thật được ghi vào sổ với phần chứng cứ đang có.', 'The true name goes into the ledger with the evidence gathered so far.'],
      ['seal_testimony', 'Niêm lời chứng để kiểm tra thêm', 'Seal the testimony for review', 'Mộc Thanh Y giữ lời chứng kín trong lúc tìm thêm vật đối chiếu.', 'Mộc Thanh Y keeps the testimony sealed while she looks for corroboration.'],
    ],
  ],
  [
    [
      ['full_sample', 'Dùng một mẫu nguyên vẹn', 'Use one intact sample', 'Mộc Thanh Y đo được nhịp khí rõ. Nhóm cần mẫu khác cho lần đối chiếu.', 'Mộc Thanh Y gets a clear reading. The party will need another sample for the control.'],
      ['split_sample', 'Chia mẫu làm đối chứng', 'Split the sample', 'Nhóm có thể so hai lần đo. Tín hiệu mỗi phần yếu hơn.', 'The party gets two readings, each with a weaker signal.'],
    ],
    [
      ['warn_yard', 'Báo cho cả sân tập', 'Warn the whole yard', 'A Linh dừng buổi tập chung và giải thích vì sao phải chờ.', 'A Linh stops the group session and explains why everyone must wait.'],
      ['isolate_group', 'Dừng riêng nhóm đã thử mẫu', 'Stop the sample group', 'Nhóm chạm mẫu tạm nghỉ cùng A Linh trong lúc các đệ tử khác tiếp tục.', 'The disciples who handled the sample rest with A Linh while the others continue.'],
    ],
    [
      ['share_with_sect', 'Báo kết quả cho tông môn', 'Report the results to the sect', 'Người giữ sân nhận kết quả sớm và có thể đổi lịch tập.', 'The training wardens get the results early enough to change the schedule.'],
      ['ask_for_control', 'Nhờ đối chiếu trước khi báo', 'Request an independent check', 'Một người kiểm tra kết quả trước khi nó được ghi vào hồ sơ ngoại môn.', 'A witness checks the findings before they enter the outer sect record.'],
    ],
  ],
  [
    [
      ['priority_shipment', 'Ưu tiên chuyến hàng thuốc', 'Prioritize the medicine shipment', 'Trạm thuốc được bổ sung trước. Hai trạm còn lại nhận hàng ở lượt sau.', 'The infirmary is restocked first. The other posts wait for the next shipment.'],
      ['split_supplies', 'Chia hàng theo từng trạm', 'Split supplies between posts', 'Mỗi trạm nhận một phần ngay. Không trạm nào đủ hàng dự phòng.', 'Each post gets supplies now, with smaller reserves at each.'],
    ],
    [
      ['public_inquiry', 'Nộp bản kê cho cuộc tra xét', 'Submit the manifest to the inquiry', 'Dấu giả vào hồ sơ và các trạm đều được báo giữ bản kê cũ.', 'The forgery enters the record and every post is told to preserve its copy.'],
      ['protected_interview', 'Gặp thủ kho ở chỗ kín', 'Meet the storekeeper privately', 'Lăng Vân Sinh bảo vệ người khai trong khi so bản kê với sổ gốc.', 'Lăng Vân Sinh protects the witness while checking the manifest against the original.'],
    ],
    [
      ['sign_deposition', 'Mời nhân chứng đứng tên', 'Let the witness sign', 'Lời khai có người chịu trách nhiệm. Một tổ trực bảo vệ nhân chứng.', 'The deposition gets a named witness and a watch protects them.'],
      ['preserve_physical_evidence', 'Dùng chứng cứ vật chất', 'Use the physical evidence', 'Danh tính nhân chứng được giữ kín. Cuộc tra xét dựa vào bản kê và dấu giả.', 'The witness stays anonymous. The inquiry relies on the manifest and the forged mark.'],
    ],
  ],
  [
    [
      ['guard_retreat', 'Tăng người giữ đường rút', 'Reinforce the retreat', 'Tổ ngoài giữ lối trong khi nhóm đọc dấu tiến với ít người hơn.', 'The outer guard keeps the retreat open while a smaller team reads the marks.'],
      ['reinforce_readers', 'Tăng người cho tổ đọc dấu', 'Reinforce the readers', 'Tổ trong sao dấu nhanh hơn. Hàn Dạ trực ở lối rút với ít người.', 'The inner party copies the marks faster. Hàn Dạ covers the retreat with fewer guards.'],
    ],
    [
      ['family_custody', 'Để gia đình giữ bản đầu', 'Give the family first custody', 'Gia đình xem bản dập trước và chọn phần họ sẵn sàng chia sẻ.', 'The family reads the rubbing first and chooses what to share.'],
      ['joint_copy', 'Cùng gia đình làm bản lưu', 'Make an archive copy together', 'Gia đình và tông môn giữ hai bản có cùng lời xác nhận.', 'The family and sect keep copies bearing the same statement.'],
    ],
    [
      ['name_now', 'Đọc lại tên trước người chứng', 'Read the names before witnesses', 'Tên người canh ấn được ghi vào biên bản với nguồn rõ ràng.', 'The keepers’ names enter the record with their source attached.'],
      ['let_families_speak', 'Đợi gia đình chọn giờ nói', 'Let the families choose when to speak', 'Nhà họ giữ bản kê trong lúc chuẩn bị lời chứng của mình.', 'The families keep the list while preparing their own testimony.'],
    ],
  ],
  [
    [
      ['meet_publicly', 'Hẹn ở nơi có người qua lại', 'Meet in public', 'Cuộc gặp dễ kiểm chứng. Lời nhạy cảm phải để đến lượt sau.', 'The meeting has witnesses. Sensitive details will have to wait.'],
      ['quiet_with_witness', 'Gặp kín và mời một nhân chứng', 'Meet privately with a witness', 'Huyết La Sát kể việc xảy ra ở chỗ giam với một người độc lập nghe cùng.', 'Huyết La Sát speaks about the prison in front of an independent witness.'],
    ],
    [
      ['hear_in_full', 'Nghe hết lời khai trước', 'Hear the full account first', 'Lời kể giữ được thứ tự sự việc. Tổ điều tra sẽ kiểm chứng sau.', 'The testimony preserves the order of events for later verification.'],
      ['verify_in_parts', 'Đối chiếu từng phần lời khai', 'Verify the account in parts', 'Người giám sát đánh dấu điểm cần kiểm chứng ngay trong buổi gặp.', 'The overseer marks disputed facts during the meeting.'],
    ],
    [
      ['public_archive', 'Gửi hồ sơ vào kho công khai', 'File the record in the public archive', 'Các trạm có thể tra hồ sơ và biết ai đã bàn giao.', 'The posts can consult the record and see who lodged it.'],
      ['independent_copies', 'Trao hai bản cho hai người giữ', 'Use two independent custodians', 'Mỗi người giữ một bản, để một lần sửa sổ không xóa được cả hai.', 'Two custodians hold copies so one alteration cannot erase the record.'],
    ],
  ],
  [
    [
      ['full_pulse', 'Đo ở nhịp khí thật', 'Measure at full pulse', 'Tổ đo ghi được đỉnh dao động. Người trực phải rời vị trí sớm hơn.', 'The survey captures the peak. The watch has to withdraw sooner.'],
      ['slow_pulse', 'Hạ nhịp để bảo vệ tổ trực', 'Slow the pulse for the watch', 'Tổ trực có thể ở lại lâu hơn. Đỉnh dao động cần đo bù.', 'The watch can stay longer. The peak will need a repeat reading.'],
    ],
    [
      ['even_flow', 'Tản khí vào cả năm đường', 'Spread qi across all five lines', 'Các điểm nối ổn định, nhưng vết đứt khó hiện rõ.', 'The junctions stay stable, with the break harder to see.'],
      ['trace_break', 'Dồn một đường để dò vết đứt', 'Concentrate one line to find the break', 'Vết đứt hiện rõ. Nhóm phải dừng sớm để hạ áp ở đường đang đo.', 'The break becomes visible. The group has to end the test early to release pressure.'],
    ],
    [
      ['invite_keeper', 'Mời người giữ ấn dự buổi đo', 'Invite the seal keeper', 'Người giữ ấn có thể nói khi nhịp đo đổi lúc đang thực hiện.', 'The keeper can report changes in breath as the reading happens.'],
      ['controlled_trial', 'Dựng phép đo đối chứng', 'Set up a controlled test', 'Người giữ ấn được nghỉ trong lúc tổ đo thử nguồn nhiễu khác.', 'The keeper rests while the team tests other sources of interference.'],
    ],
  ],
  [
    [
      ['walk_together', 'Đi cùng nàng vào ký ức', 'Enter the memory together', 'Mộc Thanh Y có người ghi lại mốc đi và vẫn giữ quyền ra hiệu dừng.', 'Mộc Thanh Y has someone to track the route and retains the right to stop.'],
      ['wait_for_signal', 'Đợi bên ngoài theo tín hiệu', 'Wait outside for her signal', 'Mộc Thanh Y tự chọn chỗ bắt đầu và có người chờ ở điểm trở về.', 'Mộc Thanh Y chooses where to start, with someone waiting at the return point.'],
    ],
    [
      ['share_redacted', 'Trao bản đã lược tên', 'Offer a copy with names removed', 'Sứ giả nói lối ngắn. Tên người trong ký ức vẫn do Mộc Thanh Y giữ.', 'The envoy reveals the short route. Mộc Thanh Y keeps control of the names.'],
      ['follow_survey', 'Giữ kín và đi theo bản đo', 'Keep it private and follow the survey', 'Nhóm giữ nguyên lời hẹn bảo mật và đi theo đường dài hơn.', 'The party keeps its promise of privacy and takes the longer route.'],
    ],
    [
      ['private_account', 'Giữ lời kể cho nàng', 'Leave the account with her', 'Lời kể được trả về cho Mộc Thanh Y, để nàng quyết định lần sau.', 'The account stays with Mộc Thanh Y to share when she chooses.'],
      ['authorized_record', 'Xin phép ghi phần nàng chọn', 'Record what she authorizes', 'Hồ sơ chỉ nhận những dòng Mộc Thanh Y đã đồng ý.', 'Only the lines Mộc Thanh Y approves go into the record.'],
    ],
  ],
  [
    [
      ['outer_post', 'Giao bản đồ cho trạm ngoại môn', 'Give the map to the outer sect post', 'Người trực ngoài núi có đủ thông tin để gọi đội quay về.', 'The outer post gets what it needs to recall the expedition.'],
      ['shared_custody', 'Chia bản giữa hai người giữ', 'Share custody between two keepers', 'Hai người giữ bản có thể cùng xác nhận đường lui và yêu cầu dừng.', 'Two custodians can confirm the retreat and call for a halt.'],
    ],
    [
      ['joint_crossing', 'Đi chung với người làm chứng', 'Cross together with a witness', 'Hai nhóm nhìn thấy việc nhau làm trong lúc đi qua tầng ngoài.', 'Both groups can account for what happens on the way through.'],
      ['separate_crossing', 'Chia lượt và giữ chung lối về', 'Take turns and share the retreat', 'Hai nhóm bớt căng thẳng trong đường hẹp và cùng giữ lối rút thông.', 'The groups avoid crowding the passage and both keep a way out.'],
    ],
    [
      ['seal_route', 'Niêm bản đồ trong ca mở ấn', 'Seal the map during the opening', 'Người giữ đường giới hạn số người biết lối đến khi ca trực ổn định.', 'The route stays in limited hands until the watch is stable.'],
      ['warn_posts', 'Báo các trạm gần mạch khí', 'Warn the affected posts', 'Các trạm chuẩn bị người theo dõi khi khí đổi hướng qua ranh giới.', 'Nearby posts can watch for qi shifting across the boundary.'],
    ],
  ],
];

export function phase21MainChoice(chapter: number, order: number): ChoicePair | undefined {
  const slot = order === 3 ? 0 : order === 8 ? 1 : order === 13 ? 2 : -1;
  return choices[chapter]?.[slot];
}
