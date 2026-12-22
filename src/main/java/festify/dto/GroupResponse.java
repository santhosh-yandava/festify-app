package festify.dto;

import java.time.LocalDateTime;

public class GroupResponse {

    private Long groupId;
    private String groupName;
    private String role;
    private Long createdByUserId;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Long lastMessageId;
    private LocalDateTime lastMessageAt;
    private boolean hasUnreadMessages;

    public GroupResponse() {
    }

    public GroupResponse(Long groupId, String groupName, String role,
                         Long createdByUserId, LocalDateTime createdAt,
                         LocalDateTime updatedAt) {
        this.groupId = groupId;
        this.groupName = groupName;
        this.role = role;
        this.createdByUserId = createdByUserId;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public GroupResponse(Long groupId, String groupName, String role,
                         Long createdByUserId, LocalDateTime createdAt,
                         LocalDateTime updatedAt, Long lastMessageId,
                         LocalDateTime lastMessageAt, boolean hasUnreadMessages) {
        this.groupId = groupId;
        this.groupName = groupName;
        this.role = role;
        this.createdByUserId = createdByUserId;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.lastMessageId = lastMessageId;
        this.lastMessageAt = lastMessageAt;
        this.hasUnreadMessages = hasUnreadMessages;
    }

    public Long getGroupId() {
        return groupId;
    }

    public void setGroupId(Long groupId) {
        this.groupId = groupId;
    }

    public String getGroupName() {
        return groupName;
    }

    public void setGroupName(String groupName) {
        this.groupName = groupName;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Long getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(Long createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Long getLastMessageId() {
        return lastMessageId;
    }

    public void setLastMessageId(Long lastMessageId) {
        this.lastMessageId = lastMessageId;
    }

    public LocalDateTime getLastMessageAt() {
        return lastMessageAt;
    }

    public void setLastMessageAt(LocalDateTime lastMessageAt) {
        this.lastMessageAt = lastMessageAt;
    }

    public boolean isHasUnreadMessages() {
        return hasUnreadMessages;
    }

    public void setHasUnreadMessages(boolean hasUnreadMessages) {
        this.hasUnreadMessages = hasUnreadMessages;
    }
}