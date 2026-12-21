package festify.repository;

import festify.entity.Group;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GroupRepository extends JpaRepository<Group, Long> {

    List<Group> findByCreatedBy_IdOrderByCreatedAtDesc(Long userId);

    List<Group> findByGroupNameContainingIgnoreCase(String groupName);
}