"use client";

import { ChatBox, type ChatMessage, type ChatMember } from "@/components/work/ChatBox";
import { postComment, deleteComment } from "../../actions";
import { liveMarkTaskRead, liveTaskReadStatus } from "@/lib/work/live";

export function Thread({ taskId, initial, meId, members = [], names = {}, avatars = {} }: { taskId: string; initial: ChatMessage[]; meId: string; members?: ChatMember[]; names?: Record<string, string>; avatars?: Record<string, string> }) {
  return (
    <ChatBox
      table="work_comments"
      filterColumn="task_id"
      filterValue={taskId}
      initial={initial}
      meId={meId}
      onPost={postComment.bind(null, taskId)}
      onDelete={(id) => deleteComment(id, taskId)}
      title="คอมเมนต์"
      placeholder="คุยเรื่องงานนี้… @ เอ่ยถึงคน · แนบรูปผลงานได้"
      members={members}
      names={names}
      avatars={avatars}
      markRead={() => liveMarkTaskRead(taskId)}
      loadReads={() => liveTaskReadStatus(taskId)}
    />
  );
}
