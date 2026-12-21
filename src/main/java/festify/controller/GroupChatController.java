package festify.controller;

import festify.dto.ChatMessageResponse;
import festify.entity.GroupChatMessage;
import festify.entity.GroupMember;
import festify.entity.GroupRole;
import festify.entity.User;
import festify.repository.GroupChatMessageRepository;
import festify.repository.GroupMemberRepository;
import festify.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping("/api/groups/{groupId}/messages")
public class GroupChatController {

    private final GroupChatMessageRepository chatRepo;
    private final GroupMemberRepository memberRepo;
    private final UserRepository userRepo;

    public GroupChatController(
            GroupChatMessageRepository chatRepo,
            GroupMemberRepository memberRepo,
            UserRepository userRepo
    ) {
        this.chatRepo = chatRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
    }

    private User requireUser(Authentication auth) {
        if (auth == null || auth.getName() == null || auth.getName().isBlank()) {
            throw new IllegalArgumentException("UNAUTHORIZED");
        }
        return userRepo.findByEmail(auth.getName().trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("UNAUTHORIZED"));
    }

    private GroupMember requireMembership(Long groupId, Long userId) {
        return memberRepo.findByGroup_GroupIdAndUser_Id(groupId, userId)
                .orElseThrow(() -> new IllegalArgumentException("FORBIDDEN"));
    }

    private GroupMember requireActiveMembership(Long groupId, Long userId) {
        GroupMember membership = requireMembership(groupId, userId);
        if (!membership.isActive()) {
            throw new IllegalArgumentException("LEFT_GROUP");
        }
        return membership;
    }

    private String displayName(User user) {
        if (user.getUsername() != null && !user.getUsername().isBlank()) {
            return user.getUsername().trim();
        }
        return "Member #" + user.getId();
    }

    private String makeSnippet(String text) {
        if (text == null) return "";
        String clean = text.replaceAll("\\s+", " ").trim();
        return clean.length() <= 140 ? clean : clean.substring(0, 137) + "...";
    }

    private ResponseEntity<String> mapAuthError(IllegalArgumentException ex) {
        return switch (ex.getMessage()) {
            case "LEFT_GROUP" -> ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You left this group. Read-only access only.");
            case "FORBIDDEN" -> ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Not a group member");
            default -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("Unauthorized");
        };
    }

    private Map<Long, String> buildUsernameMap(List<GroupMember> activeMembers) {
        List<Long> userIds = activeMembers.stream()
                .map(m -> m.getUser() != null ? m.getUser().getId() : null)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        Map<Long, String> usernamesById = new HashMap<>();
        if (userIds.isEmpty()) return usernamesById;

        for (User u : userRepo.findAllById(userIds)) {
            usernamesById.put(u.getId(), displayName(u));
        }
        return usernamesById;
    }

    private record ReceiptInfo(int readCount, int unreadCount, List<String> readBy, List<String> unreadBy) {}

    private ReceiptInfo computeReceipts(
            GroupChatMessage msg,
            List<GroupMember> activeMembers,
            Map<Long, String> usernamesById
    ) {
        List<String> readBy = new ArrayList<>();
        List<String> unreadBy = new ArrayList<>();
        Long msgId = msg.getMessageId();

        for (GroupMember m : activeMembers) {
            Long memberUserId = m.getUser() != null ? m.getUser().getId() : null;
            if (memberUserId == null || Objects.equals(memberUserId, msg.getSenderId())) {
                continue;
            }
            String name = usernamesById.getOrDefault(memberUserId, "Member #" + memberUserId);
            Long lastRead = m.getLastReadMessageId();
            if (msgId != null && lastRead != null && lastRead >= msgId) {
                readBy.add(name);
            } else {
                unreadBy.add(name);
            }
        }
        return new ReceiptInfo(readBy.size(), unreadBy.size(), readBy, unreadBy);
    }

    private ChatMessageResponse toResponse(
            GroupChatMessage m,
            Long currentUserId,
            List<GroupMember> activeMembers,
            Map<Long, String> usernamesById
    ) {
        ReceiptInfo r = computeReceipts(m, activeMembers, usernamesById);
        return new ChatMessageResponse(
                m.getMessageId(),
                m.getSenderId(),
                m.getSenderName(),
                m.getSenderRole(),
                m.isDeleted() ? "This message was deleted" : m.getContent(),
                m.getReplyToMessageId(),
                m.getReplyToSenderName(),
                m.getReplyToSnippet(),
                m.isEdited(),
                m.isDeleted(),
                m.getCreatedAt(),
                Objects.equals(currentUserId, m.getSenderId()),
                r.readCount(),
                r.unreadCount(),
                r.readBy(),
                r.unreadBy()
        );
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<?> getMessages(
            @PathVariable Long groupId,
            @RequestParam(defaultValue = "0") Long afterId,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireMembership(groupId, currentUser.getId());

            List<GroupChatMessage> list = afterId > 0
                    ? chatRepo.findByGroupIdAndMessageIdGreaterThanOrderByMessageIdAsc(groupId, afterId)
                    : chatRepo.findByGroupIdOrderByMessageIdAsc(groupId);

            LocalDateTime clearedAt = membership.getChatClearedAt();
            LocalDateTime leftAt = !membership.isActive() ? membership.getLeftAt() : null;

            List<GroupMember> activeMembers = memberRepo.findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(groupId);
            Map<Long, String> usernamesById = buildUsernameMap(activeMembers);

            List<ChatMessageResponse> response = list.stream()
                    .filter(m -> {
                        LocalDateTime created = m.getCreatedAt();
                        if (created == null) return true;
                        if (clearedAt != null && !created.isAfter(clearedAt)) return false;
                        if (leftAt != null && created.isAfter(leftAt)) return false;
                        return true;
                    })
                    .map(m -> toResponse(m, currentUser.getId(), activeMembers, usernamesById))
                    .toList();

            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> sendMessage(
            @PathVariable Long groupId,
            @RequestBody Map<String, Object> body,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireActiveMembership(groupId, currentUser.getId());

            Object rawContent = body != null ? body.get("content") : null;
            String content = rawContent != null ? String.valueOf(rawContent) : null;
            if (content == null || content.isBlank()) {
                return ResponseEntity.badRequest().body("Message cannot be empty");
            }

            GroupChatMessage msg = new GroupChatMessage();
            msg.setGroupId(groupId);
            msg.setSenderId(currentUser.getId());
            msg.setSenderName(displayName(currentUser));
            msg.setSenderRole(membership.getRole().name());
            msg.setContent(content.trim());

            Object rawReplyId = body != null ? body.get("replyToMessageId") : null;
            if (rawReplyId != null) {
                Long replyId = rawReplyId instanceof Number n
                        ? n.longValue()
                        : Long.valueOf(String.valueOf(rawReplyId).trim());
                GroupChatMessage parent = chatRepo.findById(replyId).orElse(null);
                if (parent != null && Objects.equals(parent.getGroupId(), groupId)) {
                    msg.setReplyToMessageId(parent.getMessageId());
                    msg.setReplyToSenderName(parent.getSenderName());
                    msg.setReplyToSnippet(parent.isDeleted()
                            ? "This message was deleted"
                            : makeSnippet(parent.getContent()));
                }
            }

            GroupChatMessage saved = chatRepo.save(msg);

            List<GroupMember> activeMembers = memberRepo.findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(groupId);
            List<GroupMember> hiddenActiveMembers = activeMembers.stream()
                    .filter(GroupMember::isHiddenForUser)
                    .toList();

            if (!hiddenActiveMembers.isEmpty()) {
                for (GroupMember m : hiddenActiveMembers) {
                    m.setHiddenForUser(false);
                }
                memberRepo.saveAll(hiddenActiveMembers);
            }

            Map<Long, String> usernamesById = buildUsernameMap(activeMembers);
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(toResponse(saved, currentUser.getId(), activeMembers, usernamesById));
        } catch (NumberFormatException ex) {
            return ResponseEntity.badRequest().body("Invalid replyToMessageId");
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @PostMapping("/read")
    @Transactional
    public ResponseEntity<?> markRead(
            @PathVariable Long groupId,
            @RequestBody Map<String, Long> body,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireActiveMembership(groupId, currentUser.getId());

            Long lastReadId = body != null ? body.get("lastReadMessageId") : null;
            if (lastReadId == null || lastReadId <= 0) {
                return ResponseEntity.badRequest().body("lastReadMessageId is required");
            }

            Long currentLastRead = membership.getLastReadMessageId();
            if (currentLastRead == null || lastReadId > currentLastRead) {
                membership.setLastReadMessageId(lastReadId);
                memberRepo.save(membership);
            }
            return ResponseEntity.ok(Map.of("lastReadMessageId", membership.getLastReadMessageId()));
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @PostMapping("/clear")
    @Transactional
    public ResponseEntity<?> clearChatForMe(
            @PathVariable Long groupId,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireMembership(groupId, currentUser.getId());
            membership.setChatClearedAt(LocalDateTime.now());
            memberRepo.save(membership);
            return ResponseEntity.ok(Map.of("message", "Chat cleared for you"));
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @PostMapping("/bulk-delete")
    @Transactional
    public ResponseEntity<?> bulkDeleteMessages(
            @PathVariable Long groupId,
            @RequestBody Map<String, List<Long>> body,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireActiveMembership(groupId, currentUser.getId());

            List<Long> messageIds = body != null ? body.get("messageIds") : null;
            if (messageIds == null || messageIds.isEmpty()) {
                return ResponseEntity.badRequest().body("messageIds cannot be empty");
            }

            boolean isAdmin = membership.getRole() == GroupRole.ADMIN;
            List<Long> deletedIds = new ArrayList<>();

            for (Long id : messageIds) {
                if (id == null) continue;
                GroupChatMessage msg = chatRepo.findById(id).orElse(null);
                if (msg == null || !Objects.equals(msg.getGroupId(), groupId) || msg.isDeleted()) {
                    continue;
                }
                boolean isOwner = Objects.equals(currentUser.getId(), msg.getSenderId());
                if (!isOwner && !isAdmin) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body("Not allowed to delete message #" + id);
                }
                msg.setDeleted(true);
                chatRepo.save(msg);
                deletedIds.add(id);
            }

            return ResponseEntity.ok(Map.of("deletedIds", deletedIds));
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @PatchMapping("/{messageId}")
    @Transactional
    public ResponseEntity<?> editMessage(
            @PathVariable Long groupId,
            @PathVariable Long messageId,
            @RequestBody Map<String, String> body,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireActiveMembership(groupId, currentUser.getId());

            String newContent = body != null ? body.get("content") : null;
            if (newContent == null || newContent.isBlank()) {
                return ResponseEntity.badRequest().body("Message cannot be empty");
            }

            GroupChatMessage msg = chatRepo.findById(messageId).orElse(null);
            if (msg == null || !Objects.equals(msg.getGroupId(), groupId) || msg.isDeleted()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Message not found");
            }

            boolean isOwner = Objects.equals(currentUser.getId(), msg.getSenderId());
            boolean isAdmin = membership.getRole() == GroupRole.ADMIN;
            if (!isOwner && !isAdmin) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Not allowed to edit this message");
            }

            msg.setContent(newContent.trim());
            msg.setEdited(true);
            GroupChatMessage saved = chatRepo.save(msg);

            List<GroupMember> activeMembers = memberRepo.findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(groupId);
            Map<Long, String> usernamesById = buildUsernameMap(activeMembers);
            return ResponseEntity.ok(toResponse(saved, currentUser.getId(), activeMembers, usernamesById));
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }

    @DeleteMapping("/{messageId}")
    @Transactional
    public ResponseEntity<?> deleteMessage(
            @PathVariable Long groupId,
            @PathVariable Long messageId,
            Authentication auth
    ) {
        try {
            User currentUser = requireUser(auth);
            GroupMember membership = requireActiveMembership(groupId, currentUser.getId());

            GroupChatMessage msg = chatRepo.findById(messageId).orElse(null);
            if (msg == null || !Objects.equals(msg.getGroupId(), groupId)) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Message not found");
            }

            boolean isOwner = Objects.equals(currentUser.getId(), msg.getSenderId());
            boolean isAdmin = membership.getRole() == GroupRole.ADMIN;
            if (!isOwner && !isAdmin) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Not allowed to delete this message");
            }

            msg.setDeleted(true);
            chatRepo.save(msg);
            return ResponseEntity.ok("Message deleted");
        } catch (IllegalArgumentException ex) {
            return mapAuthError(ex);
        }
    }
}