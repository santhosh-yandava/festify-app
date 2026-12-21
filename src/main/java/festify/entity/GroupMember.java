package festify.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "group_users",
    uniqueConstraints = @UniqueConstraint(columnNames = {"group_id", "user_id"})
)
public class GroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "group_member_id")
    private Long groupMemberId;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    private Group group;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private GroupRole role;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private LocalDateTime joinedAt;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    @Column(name = "hidden_for_user", nullable = false)
    private boolean hiddenForUser = false;

    @Column(name = "chat_cleared_at")
    private LocalDateTime chatClearedAt;

    @Column(name = "last_read_message_id")
    private Long lastReadMessageId;

    public Long getLastReadMessageId() {
        return lastReadMessageId;
    }

    public void setLastReadMessageId(Long lastReadMessageId) {
        this.lastReadMessageId = lastReadMessageId;
    }

    public LocalDateTime getChatClearedAt() {
        return chatClearedAt;
    }

    public void setChatClearedAt(LocalDateTime chatClearedAt) {
        this.chatClearedAt = chatClearedAt;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public LocalDateTime getLeftAt() {
        return leftAt;
    }

    public void setLeftAt(LocalDateTime leftAt) {
        this.leftAt = leftAt;
    }

    public boolean isHiddenForUser() {
        return hiddenForUser;
    }

    public void setHiddenForUser(boolean hiddenForUser) {
        this.hiddenForUser = hiddenForUser;
    }

    @PrePersist
    protected void onCreate() {
        this.joinedAt = LocalDateTime.now();
        if (this.role == null) {
            this.role = GroupRole.MEMBER;
        }
    }

    public GroupMember() {
    }

    public GroupMember(Long groupMemberId, Group group, User user,
                       GroupRole role, LocalDateTime joinedAt) {
        this.groupMemberId = groupMemberId;
        this.group = group;
        this.user = user;
        this.role = role;
        this.joinedAt = joinedAt;
    }

    public Long getGroupMemberId() { return groupMemberId; }
    public void setGroupMemberId(Long groupMemberId) { this.groupMemberId = groupMemberId; }
    public Group getGroup() { return group; }
    public void setGroup(Group group) { this.group = group; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public GroupRole getRole() { return role; }
    public void setRole(GroupRole role) { this.role = role; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public void setJoinedAt(LocalDateTime joinedAt) { this.joinedAt = joinedAt; }
}