package festify.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ChatMessageResponse(
        Long messageId,
        Long senderId,
        String senderName,
        String senderRole,
        String content,
        Long replyToMessageId,
        String replyToSenderName,
        String replyToSnippet,
        boolean edited,
        boolean deleted,
        LocalDateTime createdAt,
        boolean mine,
        int readCount,
        int unreadCount,
        List<String> readBy,
        List<String> unreadBy
) {}