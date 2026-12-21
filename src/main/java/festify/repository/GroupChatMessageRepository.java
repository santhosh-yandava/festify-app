package festify.repository;

import festify.entity.GroupChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface GroupChatMessageRepository extends JpaRepository<GroupChatMessage, Long> {
    List<GroupChatMessage> findByGroupIdOrderByMessageIdAsc(Long groupId);
    List<GroupChatMessage> findByGroupIdAndMessageIdGreaterThanOrderByMessageIdAsc(Long groupId, Long afterId);
    List<GroupChatMessage> findByGroupIdAndCreatedAtAfterOrderByMessageIdAsc(Long groupId, LocalDateTime afterTime);
    List<GroupChatMessage> findByGroupIdAndMessageIdGreaterThanAndCreatedAtAfterOrderByMessageIdAsc(
            Long groupId, Long afterId, LocalDateTime afterTime);
}